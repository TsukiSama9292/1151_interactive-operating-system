# 03 — 棋盤 UI 與紙張插畫視覺重做

- Status: completed
- Feature: `gpu-20-tile-board`
- 對應 User Stories: 1、2、4、8、9、14

## 範圍

- 改 `src/lib/ui.ts` 的 `ringCell(index, size)` 為 6×6 順時針版：index 0 在右下（`row=size-1, col=size-1`），沿下邊向左 → 左邊向上 → 上邊向右 → 右邊向下；公式由 `size` 推得，不得硬編 7。補逐格對照測試（20 格 index ↔ row／col）。
- 重做 `src/components/Board.tsx` 與 `src/styles/app.css`、`src/styles/tokens.css`：
  - Grid 改為 `repeat(6, 1fr)`（以 board 的 `size` 驅動，不硬編 7）；外圈 20 格＋中央 4×4 區放「AI 晶片島」插畫（新增原創 SVG 資產 `src/assets/ai-chip-island.svg`：資料中心、風力發電、圖書館、機器人與六主題地標意象）。
  - 紙張插畫風：紙紋底色、手繪感邊框、AI 科技藍＋金色；色彩與間距只用 `tokens.css` 的語意 token（含新增 `--tile-*` 型別色分級），元件不寫死 hex／inline style。
  - 每格含圖示＋文字標籤：題目格標基礎／進階／挑戰與獎勵（+1／+2／+3），事件格標 +2／+3／−2／暫停／入監，角落標 GO／機會／監獄／命運；不用顏色單獨傳達資訊。
  - 角色原創 SVG：工程師、設計師、記者、學生＋機器人嚮導「小算」（新增 `src/assets/characters/*.svg` 或單一 sprite 檔），供棋子標記、玩家列表與卡牌插圖共用；風格一致、不仿真人。
- 改 `src/components/Game.tsx`：
  - 開局人數選擇（2／3／4 人，預設 3）與預設角色名稱（依序為四位角色名），選定後才 `createGame`；已存檔則直接續玩，不強制重選。
  - 移除 `StationPanel` 的 import 與渲染，並刪除 `src/components/StationPanel.tsx`；移除提示按鈕接線（`onHint`、`hintUsed`、`hintLine`）。
  - `WAIT_ROLL` 且當前玩家 `skipTurns > 0` 時顯示「暫停一回合」橫幅與「跳過本回合」按鈕，按下只呼叫 core 的 `passSkippedTurn` 後存檔；畫面同步重播本回合提示。
  - 全桌事件（換手、入監、破產、再擲一次）沿用 banner 機制文案更新為新規則語彙。
- 改 `QuizPanel`：題目前顯示難度標籤與獎勵金額；移除「提示（獎勵減半）」按鈕；作答區保留 `aria-live`，答錯顯示圖示＋「答錯 −1 GPU」文字與一句解析。
- 改 `CardPanel`：顯示卡的角色插圖（依 `art` 對應資產）、迷因標題、效果文字與 `knowledge` 說明；機會／命運色調分明。
- 改 `PlayerList` 與 `GameOverPanel`：每位玩家顯示角色圖示、目前位置格名、GPU、答對／答錯數；`GameOverPanel` 顯示優勝者、最終 GPU、答對數、各主題表現與錯題回顧（題目、玩家答案 `stats.attempts.given`、正解、解析；無錯題時顯示空狀態）。
- 鍵盤操作保留並適配新方向：方向鍵以螢幕上下左右巡覽 6×6 格位、Enter 選格；觸控目標 ≥44px、focus ring 可見、焦點順序等於回合流程。
- 動畫尊重 `prefers-reduced-motion: reduce`（翻卡、光環、橫幅改直接切換）；棋盤 `aspect-ratio` 縮放，1024×768 無橫向捲動，正文 ≥16px、關鍵數字 ≥24px。

## 驗收條件

- 螢幕棋盤為 6×6、20 格位置與四角（右下 GO、左下機會、左上監獄、右上命運）正確，中央為 AI 晶片島而非重複文字。
- 2／3／4 人可開局；玩家角色與棋子顏色、ArUco ID（10–13）順序一致。
- 純鍵盤、純滑鼠各可推進完整流程（開局→擲骰→答題／抽卡→結算）；暫停橫幅可手動跳過換手。
- 結束畫面含勝負、答對數、主題表現與錯題回顧（題目／你的答案／正解／解析）。
- 全站無算力站面板、無提示按鈕殘留；`pnpm test` 元件測試與 `pnpm typecheck`／`pnpm lint` 全綠。

## 測試決策

- TDD 邊界：`ringCell` 純函式先寫 20 格對照測試；元件以 Testing Library 驗證人數選擇、難度標籤、暫停按鈕、錯題回顧可見文字。
- 視覺以 1024×768 截圖人工檢查：中央插畫、紙紋、字級、對比、無橫向捲動；並以 2 公尺可讀標準檢查 GPU 與骰點字級。
- 插畫資產皆為本 repo 原創 SVG，不引用外部圖。

## 阻塞關係

- 阻塞：01、02。
- 被阻塞：05（AR 疊合位置）、06（E2E 與文件）。

## 修補紀錄（feat 分支 review）

- QuizPanel 答錯扣分改由 `wrongPenalty` prop 參數化（原寫死 −1）。
- GameOverPanel 各主題改顯示「答對／總數」（attempts 彙總）；並列優勝者顯示全部姓名。
