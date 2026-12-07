# 02 — 資料與核心邏輯移植

- Status: completed
- Feature: `nextjs-migration`
- 對應 User Stories: 2、3、5

## 範圍

- 把既有 `prototype/data/*.json`（config、board、questions、cards、vision、fixture、aruco-markers）搬到 `src/data/`，改由 TypeScript import 讀取。
- 把核心純函式搬到 `src/lib/`：狀態機（core）、事件整合（flow）、CV 管線（vision）、AR 對位與內容規格（ar-render、ar-content）、存檔（storage）。
- 既有 49 項 `node --test` 全改成 Vitest；opencv.js 在 Vitest 環境的載入方式需調整並驗證。
- 維持「數值集中 JSON、core 不碰 DOM／相機、localStorage 版本 key、不存個資」的契約。

## 驗收條件

- `pnpm test` 49 項以上全綠（移植後測試数量不減少）。
- JSON 內容與既有資料一致（題目、卡片、棋盤、設定、ArUco 花樣）。
- TypeScript 通過 typecheck；`src/lib/` 不 import React／DOM。

## 測試決策

- 先紅後綠：確認 Vitest 版測試確實執行而非略過。
- opencv.js 由 pnpm 套件提供；實測 `@techstark/opencv-js@5.0.0-release.1` 在 Node 中對多標記影像只回傳 1 筆（與已驗證的官方 4.13.0 不同）。因此 Vitest 以 `fixture-detection.json` 的golden偵測結果測純映射／穩定化邏輯；**真實 ArUco 辨識必須在 Playwright 瀏覽器端驗證**（工單 06）。此事實需如實回報，不可宣稱 npm 版已完整取代舊版。

## 阻塞關係

- 阻塞：01。
- 被阻塞：03、04、05。

## Code Review 處置（2026-12-07，雙代理 Standards + Spec）

### Standards 軸

| 發現 | 嚴重度 | 處置 |
|---|---|---|
| `core.ts` 卡片移動硬編棋盤大小 `24`（且為必真的死分支） | 硬 | 改用 `state.boardSize`（由 `board.json` 推得） |
| 題庫耗盡時回退 `questions[0]`，違反「同題不重複」 | 硬 | 抽出 `drawQuestion()`；耗盡回 `null`，改為結算並寫 log；新增測試 |
| `storage.isValid` 未查 `rngSeed`／牌堆，且欄名 `deck` 與契約 `deckState` 不符 | 硬 | 补全 schema 檢查；狀態欄位統一改為 `deckState`；新增 `storage.test.ts` |
| 沒有集中 JSON 讀取層，測試各自 `readFileSync` | 偏差 | 新增 `src/lib/data.ts` 用 import 集中讀取；七個測試檔改為引用它 |
| ESLint 對全體 `src/**` 關閉 `no-explicit-any` | 判斷 | 縮窄到僅移植檔（`lib/`、`tests/`、OpenCV 宣告），新程式碼仍受檢查 |
| `useHint` 未使用的 `_config` 參數 | 判斷 | 移除 |
| `prototype/aruco-probe.html` 仍指向已移除的 `vendor/opencv.js` | 低 | 刪除（屬工單 06 移除 prototype 範圍） |
| QUIZ／CARD／STATION 不在 `database-design.md` 的 phase 圖中 | 偏差 | 保留：三者是 `TRIGGER_TILE` 等待輸入的子狀態，`settle()` 即 SETTLE 步驟；已於 `core.ts` 註解標明，避免破壞 49 項移植測試的既有行為 |
| `settle`／`rankPlayers` 依賴 `attachBoard` 注入的 `_board` | 判斷 | 保留並標註：移植既有設計；示例一律先呼叫 `attachBoard` |

### Spec 軸

| 發現 | 處置 |
|---|---|
| 「改由 TypeScript import 讀取」未落實 | 以 `src/lib/data.ts` 補上（見上） |
| npm 版 ArUco API 相容性未驗證 | 新增子程序測試驗證 `Mat`／`DICT_4X4_50`／`aruco_ArucoDetector`／`aruco_DetectorParameters`／`aruco_RefineParameters`／`MatVector`／`intAt` 皆存在；Vitest 的 ESM interop 會對 Emscripten thenable 誤呼叫 `then`，故改由 Node 原生載入驗證 |
| golden 與夾具宣告 `deepEqual` 形成循環自證 | 如實改標為「宣告參考值交叉核對」；**不宣稱是 npm 版實測輸出**。實測事實：`@techstark/opencv-js@5.0.0-release.1` 在 Node 對 `fixture-board.gray` 只回傳 1 筆（id `2`），與官方 4.13.0 不同；真實多標記辨識留待工單 06 瀏覽器端驗證 |
| 未使用 assets（`piece-*.svg`、`fixture-board.png/.gray`）屬工單 04/05 範圍 | 留在工作區，於使用它的工單再一併提交 |

### 驗證

`pnpm test` 10 檔／60 項全綠（原 49 項移植 + 新增 11 項）、`pnpm typecheck`、`pnpm lint` 皆通過。
