# 05 — AR 渲染與內容移植

- Status: completed
- Feature: `nextjs-migration`
- 對應 User Stories: 3、4、6

## 範圍

- 移除 Three.js vendor 檔，改用 pnpm 套件；AR 引擎維持 Three.js。
- 移植 AR 對位／標記規格／場景／內容模組到 `src/lib/`：透明 canvas 疊合於影片、玩家光環、算力站模型、格位型別指示、答題／抽卡特效與跳過。
- 鏡頭失敗／無 WebGL／`prefers-reduced-motion` 降級不破版；特效圖示＋文字與跳過按鈕保留。
- 顏色仍讀 `tokens.css`；AR 模組只讀狀態、不改遊戲。

## 驗收條件

- 固定俯視下 3D 標記與棋子對齊（以合成夾具驗證投影與 letterbox）。
- 無 WebGL／無鏡頭／減少動態效果仍能玩完整局。
- 特效圖示＋文字可見、可跳過、不阻塞狀態機。
- typecheck／lint／Vitest 全過。

## 測試決策

- Testing Library 測特效文字與跳過按鈕；純函式測對位與規格。
- 不在 AR 模組直接 import 狀態機或相機模組。

## 阻塞關係

- 阻塞：03、04。
- 被阻塞：06。

## Code Review 處置（雙代理 Standards + Spec）

### Standards 軸

| 發現 | 嚴重度 | 處置 |
|---|---|---|
| `ar-scene.ts` 的 `fallbackColors`／`fallbackByToken` 重複 `tokens.css` 的 hex，形成第二份色彩來源 | 硬 | 移除對照表；`cssColor()` 只讀 CSS 自訂屬性，讀不到時用中性渲染色 `0x888888`（非 token 值） |
| 格位型別 → 幾何形狀的對照重複兩次（shape map + if 鏈） | 判斷 | 改為單一 `geometryByKind` factory map |
| `setReducedMotion`／`animated`／`icon`/`label` 看似未用 | 判斷 | `setReducedMotion` 改在 RAF 每幀呼叫以跟隨系統切換；`effectSpec` 的 icon+label 由 UI 特效標籤呈現 |

### Spec 軸

| 發現 | 處置 |
|---|---|
| 無 WebGL 時靜默降級，缺少原型的可理解訊息 | `ensureArScene()` 回 null 時顯示「WebGL 不可用：已停用 3D 疊合，棋盤操作不受影響。」 |
| 狀態變更後 AR 內容過期（只在 CV 穩定幀更新） | 新增 `[state]` effect：用最後四角＋當前玩家位置刷新光環／算力站／指示；手動移動、買地、答題後也同步 |
| `prefers-reduced-motion` 即時切換未套用到場景 | RAF 每幀呼叫 `setReducedMotion(prefersReducedMotion())` |
| 「無 WebGL／無鏡頭／減少動態效果仍能玩完整局」缺明確測試 | 補「有 canvas 但無 WebGL 也回 null 不拋例外」；既有 game.test 全流程即在無 WebGL 的 jsdom 下通過；完整桌面情境由工單 06 Playwright 驗證 |

### 驗證

`pnpm test` 14 檔／82 項、`pnpm typecheck`、`pnpm lint`、`pnpm build` 全綠。
