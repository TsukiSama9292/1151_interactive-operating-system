# 驗收截圖（1600×1000／1024×768）

工單 11 的介面驗收截圖，涵蓋 3D 主視角、答題面板、相機 AR 與列印素材頁。
兩組解析度各自獨立截圖，沒有縮放後裁切；`1024×768` 是專案宣告的最低支援尺寸。

| 檔案 | 畫面 |
| --- | --- |
| `main-1600x1000.png`、`main-1024x768.png` | 首頁 3D 主視角、HUD、小地圖與回合控制 |
| `quiz-1600x1000.png`、`quiz-1024x768.png` | 進階題答題面板（送出前） |
| `ar-1600x1000.png`、`ar-1024x768.png` | 相機 AR 視圖，摘要「棋盤四角 4/4 · 代表物 3」、手動確認可按 |
| `print-1600x1000.png`、`print-1024x768.png` | `/print` 列印素材頁 |

## 產生方式

- 一鍵重產：`pnpm run acceptance:shots`（需先啟動 `pnpm dev` 或 `pnpm start`，並執行 `pnpm run demo:cv`
  產生 `scripts/cv-demo/out/origin.y4m`）。腳本依序跑兩個 viewport，直接覆寫下表
  八張圖；全程走正式 UI 與存檔，沒有測試專用旗標。
- 3D 主視角、列印：以 UI 開新局／直接開 `/print`。
- 答題與相機 AR：先寫入與 `e2e/game-flow.spec.ts` 相同形狀的存檔
  （`rngSeed 42／rngIndex 14`，第一次擲骰固定 1 點），再走 UI 擲骰、開相機；
  不直接改 React 狀態。AR 由 Chromium 假攝影機餵入 `origin.y4m`（3D 虛擬棋盤），
  等摘要逐字等於 `棋盤四角 4/4 · 代表物 3`、且「手動確認」可按後才截圖。
- 截圖只證明版面與程式管線；實體棋盤與真實鏡頭另外實際玩過，各種照明與場地、
  投影 2 公尺可讀性仍待驗收（見 [README](../../../README.md#驗證與已知限制)）。

## 不是自動閘門

這批圖是人工驗收產物，**不由** `pnpm run e2e` 或 pre-commit 產生。版面改動後
請執行 `pnpm run acceptance:shots` 重新截圖並更新本表；自動化的版面斷言仍以
`e2e/` 的 viewport 測試為準。
