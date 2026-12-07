# 03 — 棋盤 UI 與操作流程

- Status: open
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
