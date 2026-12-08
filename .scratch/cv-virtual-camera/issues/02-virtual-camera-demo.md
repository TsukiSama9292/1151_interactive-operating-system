# 02 — 3D 虛擬攝影機 demo 與文件

**What to build:** 做一個可重複執行的 3D 虛擬攝影機 demo。用 Three.js 把現有
`board-layout.svg` 與 `piece-*.svg` 變成一個有透視、陰影、立體棋子的棋盤，
逐格截圖後用 `ffmpeg` 產 Y4M；再用 Chromium 的假攝影機把影片餵給 App。
`pnpm run demo:cv` 會自動完成「擲骰 → 依點數產生對位影片 → 餵入 → 辨識穩定 →
遊戲自動移動」的完整流程，並輸出截圖與 JSON 結果。最後把 README／開發紀錄／
新文件更新成如實的驗證狀態。

**Blocked by:** 01 — 需要可用的瀏覽器 OpenCV 與多標記讀取

**Status:** ready-for-agent

- [ ] `scripts/cv-demo/` 有 Three.js 場景、影片產生器與 Playwright 編排；`run.mjs` 是唯一入口
- [ ] `pnpm run demo:cv` 可重跑；必要時自動啟動 dev server，結束後關閉
- [ ] 3D 場景使用現有 SVG 素材，棋子有厚度與陰影，1280×720、15fps、約 4 秒
- [ ] demo 真的讓遊戲自動移動：輸出 JSON 的 `to === dice`，且 `summary` 含 7 個標記
- [ ] 成功 exit 0、失敗 exit 1 並給可理解的錯誤；逾時會保留截圖
- [ ] 截圖放 `docs/development/cv-demo/`；Y4M／frame／影片放 `scripts/cv-demo/out/` 並 gitignore
- [ ] README、`docs/development/plan.md`、新增 `docs/development/cv-virtual-camera.md` 同步；如實區分虛擬與實體驗證
- [ ] 不新增 npm 套件；`pnpm run e2e` 維持 7 情境，demo 不進 pre-commit
- [ ] 既有測試、typecheck、lint、build、文件連結全綠

## Code Review 處置（雙代理 Standards + Spec）

（實作後補）

### 驗證

（實作後補）
