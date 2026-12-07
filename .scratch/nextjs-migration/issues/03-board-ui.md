# 03 — 棋盤 UI 與操作流程

- Status: completed
- Feature: `nextjs-migration`
- 對應 User Stories: 3、4

## 範圍

- 以 React 元件實作 7×7 外圈 24 格棋盤、玩家狀態、骰子、答案面板、卡片面板、算力站面板、結束排名。
- 移植既有回合流程：擲骰 → 等棋子移動 → 觸發格位 → 結算 → 換手；手動確認、滑鼠點格、方向鍵＋Enter 選格永久可用。
- localStorage 存檔／讀檔／清除，重整可續玩。
- 沿用 `tokens.css` 與既有 CSS，不引入 Tailwind。
- Testing Library 測關鍵元件與操作流程。

## 驗收條件

- 可完成一局：擲骰→移動→答題／抽卡／算力站→結算→換手→破產排名。
- 無攝影機時純滑鼠／鍵盤可玩完；答對答錯有圖示＋文字，不只靠顏色。
- 焦點順序＝回合順序；觸控目標 ≥44px；`role="status"`／`aria-live` 正確。
- 元件測試通過；typecheck／lint 通過。

## 測試決策

- Testing Library 測棋盤格、題目面板、手動確認、結束排名。
- 不直接改 `state.phase`；所有轉移仍走 `src/lib/` 核心函式。

## 阻塞關係

- 阻塞：02。
- 被阻塞：05、06。

## Code Review 處置（雙代理 Standards + Spec）

### Standards 軸

| 發現 | 嚴重度 | 處置 |
|---|---|---|
| 提示減半獎勵的規則寫在 `Game.tsx`，繞過 core | 硬 | 規則移回 `core.useHint(state, config)`；新增 `quizReward()` 做為獎勵公式唯一入口，UI 只接線 |
| 註解出現簡體「发生」 | 硬 | 改為「發生」 |
| 靜態 `aria-pressed="false"` 按鈕無切換語意 | 硬 | 移除 |
| 答錯Feedback整句用 `--c-danger`，且無「答錯」文字 | 硬 | 改中性色＋⚠️/❌ 圖示＋文字；core 的 banner 加 ✅/❌ 與「答對／答錯」 |
| `ringCell`／棋盤 7×7 與 6/12/18 硬編 | 硬 | `ringCell(index, size)` 由 `board.json.size` 推得；`Board` 的 Arrow 步長也改用 size；`ar-render.ts` 重複的 ring 邏輯改引用 `ui.ts` |
| Modal 無 focus trap，背景仍可 Tab | 判斷 | 新增 `useDialogFocus()`，四個面板聚焦第一個可操作元素並讓 Tab 在對話框內循環 |
| 非 MOVING 時 24 格仍 `tabIndex=0` | 判斷 | 改 `tabIndex={enabled ? 0 : -1}`，焦點順序跟回合走 |
| `phase: string` 等原始型別 | 判斷 | `PHASE as const` + `Phase` 型別；`GameState.phase` 改用 `Phase` |
| `QuizPanel`／`StationPanel` props 資料團 | 判斷 | 改為直接傳 `pending` 子型別 |

### Spec 軸

| 發現 | 處置 |
|---|---|
| 缺卡片／算力站／結束排名與「重整續玩」測試 | 補 4 項 Testing Library 測試（抽卡、購買、重新掛載續玩、破產排名） |
| 過路費不足時 `pay` 拋例外、`decline` 也拋例外，對話框死結、破產無法達成 | 改 `core.resolveStation`：`pay` 不足時餘額轉負，由 `settle()` 半價變賣／破產；UI 的「放棄」在欠款時禁用並改為「仍須支付」；同步更新 core 測試 |
| 手動確認永遠只印指引，不推進移動 | 保留為 stub：CV 結果由工單 04 提供；目前明確告知「請點格位或方向鍵選格」，不假裝可確認 |
| 「啟動辨識」按鈕屬工單 04 範圍 | 保留占位入口（不呼叫 `getUserMedia`），工單 04 直接接上；已如實標註 |
| 手動選格覆寫骰點顯示 | 保留：`flow.ts` 以實際步數更新 dice 是既有設計，手動覆蓋本就允許任意格 |

### 驗證

`pnpm test` 12 檔／73 項、`pnpm typecheck`、`pnpm lint`、`pnpm build` 全綠。
