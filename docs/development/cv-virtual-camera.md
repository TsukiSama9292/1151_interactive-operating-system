# 3D 虛擬攝影機 — 真 ArUco 辨識的自動化驗證

這份文件說明 `pnpm run demo:cv` 如何用「3D 虛擬棋盤＋Chromium 假攝影機」驗證
瀏覽器端的真實 ArUco 辨識管線，以及它與實體印刷棋盤驗證的差別。

## 為什麼需要這個 demo

在這之前，「真實多標記辨識」只有 Node 端的間接驗證與 `?fakeCv=1` 測試接縫，
從未在瀏覽器用真正的 `getUserMedia` 影格跑過。實際追查後發現三個會讓真辨識
完全不可用的問題（皆已修正）：

1. **OpenCV 載入失敗**：直接 `await import("@techstark/opencv-js")` 會被
   Turbopack 當成 thenable，拋 `Promise.prototype.then called on incompatible receiver`。
   改由 `src/lib/opencv-loader.ts` 統一轉出後解決。
2. **只讀到 1 個標記**：`vision.detect()` 假設 `ids` 是 N×1，但 5.0 build 回傳 1×N。
   改用 `ids.total()` 取數量並依 `rows`／`cols` 讀取。
3. **影片停在第一幀**：`<video>` 只設 `srcObject`，沒有 `autoPlay` 也沒有 `play()`。
   補上後才拿得到影格。

修正後，需要一個可重複的方式證明整條管線真的能跑，而不是只有單元測試。

## demo 怎麼運作

`pnpm run demo:cv` 執行 `scripts/cv-demo/run.mjs`，流程如下：

1. **擲骰**：開 App、按「新遊戲」、按「擲骰」，從 `localStorage` 取得點數 D 與
   目前格位；目標格為 `(目前格位 + D) % 棋盤格數`，格數讀 `src/data/board.json`。
2. **3D 場景**：Three.js 用既有的 `src/assets/board-layout.svg` 與
   `piece-*.svg` 疊出有厚度、有陰影的棋盤；代表物 10 先在起點停留 2 秒，
   再滑到目標格；其餘代表物固定在格位 13、20。相機約 55° 俯角、±2° 緩慢擺動。
3. **逐格輸出**：以 15fps、4 秒（60 格）、1280×720 截圖，`ffmpeg` 轉成
   `board.y4m`（完整移動版）與 `origin.y4m`（代表物停在起點版）。
4. **AR 截圖**：起點版餵給 Chromium 假攝影機，等摘要出現
   「已辨識 7 個標記 · 角標 4/4 · 代表物 3」後截圖；代表物未動，不會觸發事件面板。
5. **自動移動**：移動版餵給假攝影機，App 的偵測迴圈辨識到代表物 10 落在骰子
   預期格位後自行完成移動；輪詢存檔確認 `players[0].position` 等於目標格。
6. **輸出**：截圖與完整結果寫入 `scripts/cv-demo/out/`；加 `--update-docs` 時
   才把三張代表性截圖複製到 `docs/development/cv-demo/`。

關鍵在於：App 完全不知道自己面對的是虛擬攝影機。它拿到的是標準
`getUserMedia` 影格，走的是和真人操作相同的 `camera.ts → vision.ts → flow.ts`
路徑，因此「辨識 → 對位 → 自動移動」的證據是真實的。

## 如何重跑

前置：`pnpm install`、系統 `ffmpeg`、`pnpm exec playwright install chromium`。

```bash
pnpm run demo:cv
```

- 若 `http://127.0.0.1:3000` 沒有 dev server，腳本會自動啟動一個，結束後關閉。
- 已跑著的 dev server 會被重用，不會被關掉。
- 可用 `CV_DEMO_BASE_URL` 指向其他位置，例如容器：
  ```bash
  CV_DEMO_BASE_URL=http://127.0.0.1:48080 pnpm run demo:cv
  ```
- 成功 exit 0，輸出 JSON 的 `to === (from + dice) % 棋盤格數`（新遊戲 `from = 0`，
  因此等於 `dice`），且 `summary` 逐字等於預期的 7 標記摘要；失敗 exit 1，
  `result.json` 會記錄錯誤；瀏覽器辨識階段失敗另留
  `scripts/cv-demo/out/failure.png`（3D 渲染或 ffmpeg 階段失敗不會有畫面）。
- 預設**不覆寫**版控中的文件截圖。要更新 `docs/development/cv-demo/`：
  ```bash
  pnpm run demo:cv -- --update-docs
  ```
- 場景參數可用 query 調整：`from`、`target`、`others`、`tilt`（俯角）、
  `duration`（秒）、`moveStart`／`moveEnd`（移動起訖秒）。`scene.html` 需透過
  demo 的靜態伺服器（或把 repo 根目錄當 web root 的伺服器）開啟，不能直接用
  `file://`，因為 Three.js 與 SVG 都走絕對路徑。棋盤尺寸與 `board-layout.svg`
  綁定，不開放調整。
- 這是開發工具，**不屬於** `pnpm run e2e` 或 pre-commit 閘門（需要 ffmpeg，
  且每次要跑十幾秒）。

單次執行約 14 秒，其中大部分時間是 60 張畫面截圖與兩段 Y4M 編碼。
`scripts/cv-demo/out/` 約 125MB（兩段 Y4M＋畫格），已列進 `.gitignore`；
只有三張代表性截圖進版控。

## 產出

![3D 虛擬棋盤與代表物](cv-demo/scene.png)

![App 的 AR 疊合與辨識摘要](cv-demo/ar-overlay.png)

![自動移動後的遊戲畫面](cv-demo/after-move.png)

| 路徑 | 內容 |
| --- | --- |
| `docs/development/cv-demo/scene.png` | 3D 棋盤與代表物（代表物已到目標格） |
| `docs/development/cv-demo/ar-overlay.png` | App 的 AR 疊合與辨識摘要（代表物仍在起點） |
| `docs/development/cv-demo/after-move.png` | 自動移動後的遊戲畫面與事件面板 |
| `scripts/cv-demo/out/result.json` | 點數、起訖格位、摘要、耗時、console 錯誤 |
| `scripts/cv-demo/out/ar-overlay.png` | AR 疊合截圖（每次執行都產生） |
| `scripts/cv-demo/out/after-move.png` | 自動移動後截圖（每次執行都產生） |
| `scripts/cv-demo/out/frames/` | 60 張 3D 畫格（不進版控） |
| `scripts/cv-demo/out/board.y4m` | 完整移動版影片（不進版控） |
| `scripts/cv-demo/out/origin.y4m` | 起點版影片（不進版控） |

## 已驗證與未驗證

**已驗證（虛擬攝影機）**

- 瀏覽器載入 `@techstark/opencv-js@5.0.0-release.1` 並執行 ArUco 偵測。
- 一張 1280×720 的 3D 渲染影格可同時辨識 7 個標記（4 個角標＋3 個代表物）。
- 四角標定位求得單應矩陣，代表物正確映射到格位（起點 0、目標格 D）。
- App 的偵測迴圈在連續穩定幀後自動完成移動，`players[0].position` 等於骰子點數。
- 兩段影片餵入期間 console 零錯誤。

**尚未驗證（需要真人與實體器材）**

- 實體印刷棋盤的尺寸誤差、紙張反光與護貝材質。
- 真實網路攝影機的對焦、曝光、白平衡與鏡頭畸變。
- 桌面照明不均、代表物遮擋角標、玩家手部入鏡等真實情境。
- 列印顏色偏差對 ArUco 解碼率的影響。

虛擬攝影機證明的是**程式管線正確**，不是**實體環境可用**。這兩件事在文件與
回報中必須分開講。

## 檔案結構

```
scripts/cv-demo/
├── run.mjs       # 唯一入口：擲骰、產生 Y4M、假攝影機驗證、輸出 JSON
├── scene.html    # 3D 場景頁（1280×720 canvas）
└── scene.js      # Three.js 棋盤、代表物、燈光、相機擺動與移動動畫
```
