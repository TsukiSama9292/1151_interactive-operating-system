# Tokens & Styling — 樣式規範

`prototype/css/tokens.css` 是唯一的設計 token 來源；其餘樣式檔只用 token，
不重複定義顏色／間距。

## Token（語意化）

- 色彩：`--c-bg` `--c-surface` `--c-text` `--c-muted` `--c-accent`
  `--c-success` `--c-danger` `--c-gold`（GPU）等語意名，不做 `blue-500` 這類
  色票名。
- 間距：`--sp-1`～`--sp-8`（4px 基準）；圓角 `--r-sm/md/lg`；
  字級 `--fs-sm/md/lg/xl`。
- 字型：系統字型棧 `"Noto Sans CJK TC", "Noto Sans TC", system-ui, sans-serif`
  （與心智圖、企劃書一致），**不 import 新字型**。
- 金色系只給 GPU／資產數字；紅綠只給答對答錯與破產，不做裝飾性使用。

## Usage Rules

- 不寫死 hex／rgb／rgba，一律用 `var(--…)`。
- 不加 inline style 控制顏色、間距、字級、圓陰（量測類執行期數值除外）。
- 金額、時間、題號用 `font-variant-numeric: tabular-nums`。
- 不做巢狀卡片、裝飾光斑、隨機漸層；一頁一個主色調。
- 棋盤格位的型別顏色（填空／算力站／機會／命運／充電）在 `tokens.css`
  定義一組 `--tile-*`，board.js 只掛 class。

## 響應式

- 桌機優先（本專案主要情境是投影／共用螢幕），最低支援 1024×768。
- 棋盤用 `aspect-ratio` 縮放，格位文字用 `clamp()`，不出現橫向捲動。
