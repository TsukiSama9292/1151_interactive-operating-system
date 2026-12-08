# 3D 虛擬攝影機與真辨識驗證

- Slug: `cv-virtual-camera`
- Status: agreed（工單 01 完成；工單 02 實作與 review 完成，03 待做）
- 階段：implement（工單 02 完成、待提交）

## Problem Statement

「真實多標記 ArUco 辨識」目前只有 Node 端的間接驗證與 `?fakeCv=1` 的假接縫，
從未在瀏覽器用真正的 `getUserMedia` 畫面跑過。實際用 Chromium 假攝影機測試後，
發現三個會讓真辨識完全不可用的問題：

1. `loadOpenCV()` 直接 `await import("@techstark/opencv-js")`，在瀏覽器會拋
   `Method Promise.prototype.then called on incompatible receiver [object Module]`。
   Next／Turbopack 把 CJS 模組的 namespace 當成 thenable，還沒拿到 `cv` 就失敗。
2. 即使繞過載入問題，`vision.detect()` 只依 `ids.rows` 逐列讀取（假設 N×1），
   但 `@techstark/opencv-js@5.0.0-release.1` 在瀏覽器回傳的是 1×N。
   同一張 7 標記的圖，偵測器實際找到 7 個，程式卻只讀到第 1 個。
3. 繞過前兩項後，`<video>` 只設定了 `srcObject`，既沒有 `autoPlay` 也沒有呼叫
   `play()`，畫面停在第一幀（`paused: true, currentTime: 0`），辨識永遠拿到空白畫面。

因此需要修正這三個問題，並提供一個可重複的 3D 虛擬攝影機 demo，讓
「7 個標記 → 四角定位 → 棋子格位 → AR 疊合 → 自動移動」在瀏覽器端被真正驗證，
同時如實更新文件，不再用「尚未驗證」帶過。

## Solution

- 新增 `src/lib/opencv-loader.ts`，當成唯一直接 import OpenCV 的模組；
  `camera.ts` 改成動態 import 這層 wrapper，避開 namespace thenable 問題。
- `vision.detect()` 同時支援 `1×N` 與 `N×1` 的 `ids`，用 `ids.total()` 取數量。
- `camera.start()` 在掛上 `srcObject` 後呼叫 `video.play()`，`<video>` 加 `autoPlay`；
  播放被拒時吞掉 rejection，偵測迴圈仍可續跑。
- `analyze()` 回傳棋子數量；有標記但角標不足時也回傳統計（`stable: false`），
  AR 面板才能如實顯示「辨識到幾個標記」而不是謊稱「尚未辨識到標記」。
- 新增 `scripts/cv-demo/`：Three.js 3D 棋盤、Playwright 逐格截圖、`ffmpeg` 產 Y4M、
  假攝影機餵入 App，完成一次「擲骰 → 對位 → 自動移動」的端到端展示。
- 文件更新為「虛擬攝影機已驗證多標記；實體印刷棋盤與真實鏡頭仍待驗證」。

## User Stories

1. 身為開發者，我希望在瀏覽器按「啟動辨識」不會再看到 OpenCV 載入錯誤。
2. 身為開發者，我希望同一顆 OpenCV 5.0 build 能正確讀到 7 個標記，不論 `ids` 是 `1×N` 或 `N×1`。
3. 身為展示者，我希望 AR 面板直接顯示「已辨識 7 個標記 · 角標 4/4 · 棋子 3」，一眼知道辨識狀況。
4. 身為展示者，我希望用 `pnpm run demo:cv` 就能重現 3D 棋盤被虛擬攝影機拍到的完整流程。
5. 身為展示者，我希望 demo 真的讓遊戲自動移動，而不是只顯示攝影機畫面。
6. 身為開發者，我希望 demo 的 3D 場景可調整（棋子位置、相機角度、影片長度），方便日後重複驗證。
7. 身為維護者，我希望 demo 不拖慢既有 `pnpm run e2e` 與 pre-commit 閘門。
8. 身為稽核者，我希望文件如實區分「虛擬攝影機已驗證」與「實體印刷棋盤／真實鏡頭仍待驗證」。
9. 身為維護者，我希望新增測試覆蓋 `1×N`／`N×1`、摘要文字與播放失敗分支，既有測試不得退化（目前 101 項）。
10. 身為開發者，我希望這個變更照專案流程走：grilling → spec → tickets → TDD → 雙代理 review → commit → 歸檔。

## Implementation Decisions

### OpenCV 載入

- `src/lib/opencv-loader.ts` 只做靜態 import 與 default export，不碰 DOM：
  ```ts
  import cv from "@techstark/opencv-js";
  export default cv;
  ```
- `camera.ts` 的 `loadOpenCV()` 改成動態 import 這層 wrapper，取得 `mod.default`；
  若它是 thenable 且尚未有 `Mat`，再 `await` 一次。之後維持既有的 `cv.Mat`
  輪詢與 ArUco API 檢查。此寫法已用 Chromium 假攝影機在瀏覽器實際驗證。
- 不改套件版本、不改 Next 設定、不把 OpenCV 複製到 `public/`。

### 多標記讀取

- `vision.detect()` 以 `ids.total()` 取標記數量，依 `ids.rows`／`ids.cols` 讀取：
  ```ts
  const count = ids.total();
  for (let i = 0; i < count; i++) {
    const id = ids.rows === 1 ? ids.intAt(0, i) : ids.intAt(i, 0);
    // 其餘中心點計算不變
  }
  ```
- `corners.get(i)` 的 MatVector 索引不變；`classifyMarkers` 與 `mapToTiles` 不動。
- `analyze()` 增加 `players: classified.players.length`，其他回傳欄位不變。

### 辨識摘要 UI

- 純函式 `formatDetectionSummary(result)` 放 `src/lib/ui.ts`：
  - `markers === 0` → 「尚未辨識到標記」
  - 其他 → 「已辨識 {markers} 個標記 · 角標 {corners}/{cornerTotal} · 棋子 {players}」
  - `cornerTotal` 由呼叫端傳入（`vision.cornerIds.length`），不硬編 4。
- `Game.tsx` 收到非 null 的偵測結果就更新摘要，不必等 `stable`；
  顯示在 AR 面板影片下方，小字、不用 `aria-live`（避免每 100ms 朗讀）。
- 攝影機關閉時清空摘要。

### Demo 腳本

- 位置 `scripts/cv-demo/`；`run.mjs` 是唯一入口，`pnpm run demo:cv`。
- 依賴：系統 `ffmpeg`、專案既有 `@playwright/test` 與 `three`；不新增 npm 套件。
- 靜態伺服器：用 Node 內建 `http` 服務 repo 根目錄，讓 `scene.html` 載入
  `three` 與 `src/assets/*.svg`；埠號隨機，用完即關。
- 場景：
  - 棋盤平面 990×990，材質用 `board-layout.svg`（已含四角標記）。
  - 三個玩家棋子（10、11、12）用 `piece-*.svg` 貼在薄方塊頂面，尺寸約 100×100
    棋盤單位；10 先停在目前格位，2 秒後滑到目標格；11／12 固定在格位 13、20，
    不與移動中的棋子重疊。
  - 透視相機約 55° 俯角，緩慢左右擺動 ±2°；環境光＋方向光＋柔和陰影；背景桌面。
  - 1280×720、15fps、約 4 秒（60 格）。
  - 場景參數可由 query 覆寫：`from`、`target`、`size`、`others`、`tilt`、
    `duration`、`moveStart`、`moveEnd`。
- 流程：
  1. 啟動或重用 dev server：預設 `http://127.0.0.1:3000`，可用 `CV_DEMO_BASE_URL` 覆蓋；
     必要時自動 `pnpm dev`。
  2. Session A：開 App、按「新遊戲」、擲骰，讀取點數 D、目前格位與
     `boardSize`（格數以 `board.json` 為準）。
  3. 依 D 產生兩段 Y4M：完整移動版與棋子停在起點版。目標格為
     `(目前格位 + D) % boardSize`。
  4. Session B：新的 Chromium（假攝影機指向起點版），注入存檔、按「啟動辨識」，
     等摘要出現 7 個標記後截 AR 疊合圖；棋子未動，不會跳事件面板。
  5. Session C：假攝影機指向移動版，等待自動移動：輪詢存檔的
     `players[0].position === 目標格`；逾時則失敗並保留截圖。
  6. 截圖：3D 渲染幀、App AR 疊合＋摘要、移動後畫面（含答題／事件面板）。
  7. 輸出 JSON：`ok`、`dice`、`from`、`to`、`summary`、`arSummary`、`detected`、
     `elapsedMs`、截圖路徑、`consoleErrors`；成功 exit 0，失敗 exit 1 並印出可理解的錯誤。
- 產物：`scripts/cv-demo/out/`（frames、Y4M、screenshots、result.json）進 `.gitignore`；
  代表性截圖由 `pnpm run demo:cv -- --update-docs` 複製到 `docs/development/cv-demo/`。

### 文件

- README 的「驗證與已知限制」改寫：
  - 瀏覽器端已用 3D 虛擬攝影機驗證 7 個標記、角標定位、棋子格位與自動移動。
  - 實體印刷棋盤、真實鏡頭、光線與遮擋仍待驗證。
  - 保留 `?fakeCv=1` 是測試接縫的說明。
- `docs/development/plan.md` 增加 demo 指令與原理。
- 新增 `docs/development/cv-virtual-camera.md`：工具、流程、如何重跑、已知限制。
- 更新文件中的測試數量，實際數字以 `pnpm run test` 為準。

## Testing Decisions

- 單元測試（Vitest）：
  - `vision.detect` 用 fake cv 測 `1×N` 與 `N×1` 兩種 `ids` 版面，
    斷言 7 個 id 與中心點。
  - `formatDetectionSummary` 的 0 個標記、7 個標記、角標與棋子數，以及非 4 的角標總數。
  - `camera.start()` 播放成功與 `play()` 被拒絕兩條分支。
  - 既有測試不得退化（目前 101 項）。
- 元件測試（Testing Library，視成本）：AR 面板顯示摘要；若成本過高，
  以純函式測試為主，並在 demo 端到端驗證畫面。
- Demo 端到端：
  - `pnpm run demo:cv` 必須 exit 0，且輸出 JSON 的 `to === dice`、
    `summary` 含 7 個標記。
  - 這是驗證「真辨識」的主要證據；不列入 `pnpm e2e` 與 pre-commit。
- 既有閘門：`pnpm run test`、`pnpm run e2e`（7 情境）、`pnpm typecheck`、
  `pnpm lint`、`pnpm build`、`pre-commit run --all-files`。
- 容器：改完後重建並確認 `48080` 仍可開；容器不跑 demo
  （demo 需要 ffmpeg 與 Playwright，屬開發工具）。

## Out of Scope

- 用實體攝影機、實體印刷棋盤驗證（仍需真人與鏡頭）。
- 把 demo 影片或 Y4M 放進版控。
- 改遊戲規則、題庫、卡片、棋盤資料。
- 改 OpenCV 版本或替換 ArUco 套件。
- 把 demo 加進 CI／pre-commit／`pnpm e2e`。
- 多鏡頭、即時 3D 互動、WebXR。
- 在容器內安裝 ffmpeg 或 Playwright。

## Further Notes

- 這次發現的「只回傳 1 個標記」其實是 `ids` 版面讀取錯誤，不是套件只能偵測 1 個；
  文件要用「已修正讀取方式並以虛擬攝影機驗證」的措辭，不能宣稱打敗了套件限制。
- 3D 渲染的透視、陰影與抗鋸齒可能影響偵測率；demo 若偵測不到 7 個，
  先調整棋子大小／相機角度，而不是放寬 `minStableFrames`。
- Chrome 的假攝影機會循環播放 Y4M；若不循環，最後一格仍可穩定偵測。
- `next-env.d.ts` 會因 dev／build 改寫，提交前要還原，不混進變更。
