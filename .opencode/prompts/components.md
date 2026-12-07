# Components — 原型元件所有權與共用規則

`prototype/` 是無 build 的原生 ES module 專案；每個元件＝一個 `.js` 模組
＋對應的繪製／DOM 更新函式。沒有框架，不引入 UI 函式庫。

## 模組劃分

| 模組 | 職責 |
|---|---|
| `js/main.js` | 啟動、事件接線、render 迴圈 |
| `js/core.js` | 狀態機與結算（純函式，見 database-design.md） |
| `js/data.js` | 讀取 `data/*.json` 的唯一入口 |
| `js/board.js` | 棋盤繪製、格位高亮、手動點選格位 |
| `js/dice.js` | 擲骰 UI 與動畫 |
| `js/quiz.js` | 填空題面板、答案比對、解析顯示 |
| `js/cards.js` | 機會／命運卡翻牌與效果套用 UI |
| `js/ar.js` | WebCam + OpenCV.js 辨識 + Three.js 疊合（可關閉） |
| `js/storage.js` | localStorage 存檔／讀檔／清除 |

## Extraction Rules

- 同樣的 UI 模式出現兩次才抽共用函式；不預先抽象。
- 跨模組只透過 `core.js` 的狀態與 `data.js` 的資料互動；
  `ar.js` 不得直接改遊戲狀態——辨識結果送事件給 `main.js`。
- 新增模組前先檢查既有模組是否已涵蓋；功能重疊是 code-review 的退回理由。

## 渲染規則

- 狀態變更 → `render(state)` 重畫；不做手動 DOM patch 散落各處。
- 動畫（骰子、翻卡、AR 疊合）不阻塞狀態機：動畫結束發事件，
  狀轉移本身由 core 決定。
