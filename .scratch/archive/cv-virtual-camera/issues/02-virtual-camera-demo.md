# 02 — 3D 虛擬攝影機 demo 與文件

**What to build:** 做一個可重複執行的 3D 虛擬攝影機 demo。用 Three.js 把現有
`board-layout.svg` 與 `piece-*.svg` 變成一個有透視、陰影、立體棋子的棋盤，
逐格截圖後用 `ffmpeg` 產 Y4M；再用 Chromium 的假攝影機把影片餵給 App。
`pnpm run demo:cv` 會自動完成「擲骰 → 依點數產生對位影片 → 餵入 → 辨識穩定 →
遊戲自動移動」的完整流程，並輸出截圖與 JSON 結果。最後把 README／開發紀錄／
新文件更新成如實的驗證狀態。

**Blocked by:** 01 — 需要可用的瀏覽器 OpenCV 與多標記讀取

**Status:** completed

- [x] `scripts/cv-demo/` 有 Three.js 場景、影片產生器與 Playwright 編排；`run.mjs` 是唯一入口
- [x] `pnpm run demo:cv` 可重跑；必要時自動啟動 dev server，結束後關閉
- [x] 3D 場景使用現有 SVG 素材，棋子有厚度與陰影，1280×720、15fps、約 4 秒
- [x] demo 真的讓遊戲自動移動：輸出 JSON 的 `to === dice`，且 `summary` 含 7 個標記
- [x] 成功 exit 0、失敗 exit 1 並給可理解的錯誤；逾時會保留截圖
- [x] 截圖放 `docs/development/cv-demo/`；Y4M／frame／影片放 `scripts/cv-demo/out/` 並 gitignore
- [x] README、`docs/development/plan.md`、新增 `docs/development/cv-virtual-camera.md` 同步；如實區分虛擬與實體驗證
- [x] 不新增 npm 套件；`pnpm run e2e` 維持 7 情境，demo 不進 pre-commit
- [x] 既有測試、typecheck、lint、build、文件連結全綠

## Code Review 處置（雙代理 Standards + Spec）

| 發現 | 嚴重度 | 處置 |
|---|---|---|
| `run.mjs` 硬編棋盤大小與 `from=0`，目標直接用骰子點數 | 判準 | 改讀 `board.json` 與存檔 `boardSize`，目標以 `(from + dice) % boardSize` 計算 |
| `scene.js` 硬編棋盤大小、俯角、影片長度與固定棋子，US6 只做一半 | 判準 | 全部改成 query 參數：`size`、`tilt`、`duration`、`others`、`moveStart`、`moveEnd` |
| `openSavedGame()` 在 `try` 外，導航失敗時 browser 不會關閉 | 判準 | 兩段 session 改外層 `finally` 關 browser、內層關 context |
| 每次 demo 都覆寫版控中的三張截圖，重跑即弄髒工作樹 | 判準 | 預設只寫 `out/`；加 `--update-docs` 才複製到 `docs/development/cv-demo/` |
| Ctrl-C／SIGTERM 會留下 detached 的 dev server | 判準 | 註冊 SIGINT／SIGTERM handler，`cleanup()` 同時關 dev server 與靜態伺服器 |
| 文件宣稱任何失敗都留 `failure.png`，但只有瀏覽器階段會截圖 | 判準 | 文件收窄為「瀏覽器辨識階段」；其他階段看 `result.json` 的 `error` |
| 文件契約測試只驗字串，script 被改掉仍會通過 | 判準 | 改驗 `demo:cv` 精確指令與 `run.mjs`／新文件存在；檔名改 `docs-contract.test.ts` |
| 靜態伺服器把整個 repo（含 `.env`）曝露在 loopback | 建議 | 只開放 `/scripts/cv-demo/`、`/src/assets/`、`/node_modules/three/` |
| 先拍 60 張才發現 ffmpeg／Playwright 缺失 | 建議 | 開頭 preflight 檢查 ffmpeg 與 `@playwright/test` |
| `frame-050` 是魔術數字，改 FPS／長度即壞 | 建議 | 由 `Math.round(MOVE_END * FPS)` 計算並夾在範圍內 |
| catch 寫 `result.json` 時 `OUT` 可能不存在 | 建議 | 寫入前先 `mkdirSync(OUT, { recursive: true })` |
| `aruco-detect.test.ts` 註解稱真辨識由 E2E 驗證、Node 只回 1 筆 | 建議 | 改指 `pnpm run demo:cv`，並澄清該測試只驗 API 介面 |
| 文件「ffmpeg 壓成 Y4M」不精確（Y4M 未壓縮） | 建議 | 改為「轉成 Y4M」 |
| spec 與實作不一致（棋子 13／20、移動動畫、JSON 欄位、三個問題） | 判準 | 更新 spec 的場景、流程、JSON 契約與狀態 |

## 驗證

- review 修正後重跑 `pnpm run demo:cv`：`dice: 5`、`from: 0`、`to: 5`、
  `summary: "已辨識 7 個標記 · 角標 4/4 · 棋子 3"`、`consoleErrors: []`、約 14.3 秒。
- 再以 `pnpm run demo:cv -- --update-docs` 更新三張文件截圖（`docsUpdated: true`）。
- 兩段 Y4M 皆由 3D 場景產生；起點版另存乾淨的 AR 截圖，移動版觸發自動移動。
- 真 OpenCV 對渲染的起點幀與目標幀各辨識 7 個標記、角標 4/4、棋子 10／11／12。
- 截圖：`docs/development/cv-demo/scene.png`（105K）、`ar-overlay.png`（181K）、
  `after-move.png`（176K）；`scripts/cv-demo/out/` 125MB 已 gitignore。
- `pnpm test` 18 檔 101 項、typecheck、lint、build、e2e 7/7、doc-links 全綠。
