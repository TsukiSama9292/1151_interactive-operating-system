# 01 — 瀏覽器 OpenCV 載入、多標記讀取與辨識摘要

**What to build:** 讓瀏覽器的真辨識第一次真的跑起來。先把 OpenCV 的動態 import 包一層
`opencv-loader.ts`，避開 Next／Turbopack 把 CJS namespace 當 thenable 的問題；
再讓 `vision.detect()` 同時支援 `1×N` 與 `N×1` 的 `ids`，不再只讀到第 1 個標記。
最後在 AR 面板加一行辨識摘要，讓 demo 與真人都能看到「幾個標記、幾個角標、幾個棋子」。
這張工單只碰載入與讀取，不做 3D 影片；驗證時可用暫時產生的 fixture 影片手動確認。

**Blocked by:** None — can start immediately

**Status:** completed

- [x] 新增 `src/lib/opencv-loader.ts`，是唯一直接 import `@techstark/opencv-js` 的模組；`camera.ts` 改為動態 import 它
- [x] 瀏覽器按「啟動辨識」不再出現 `Promise.prototype.then called on incompatible receiver`
- [x] `camera.start()` 會啟動影片播放，避免假攝影機／真攝影機停在第一幀
- [x] `vision.detect()` 用 `ids.total()` 取數量，`1×N` 與 `N×1` 都能讀到全部標記
- [x] 單元測試先紅後綠：fake cv 的 `1×N`／`N×1` 各驗一次，斷言 7 個 id 與中心點
- [x] `formatDetectionSummary()` 純函式與 AR 面板摘要行完成；0 個標記與 7 個標記都有測試
- [x] 用暫時產生的 fixture Y4M＋Chromium 假攝影機手動確認：真 OpenCV 載入、辨識到格位、摘要顯示 7 個標記
- [x] 既有測試（101 項）、`pnpm typecheck`、`pnpm lint`、`pnpm build` 全綠
- [x] 照 TDD：先寫測試（紅）→ 最小實作（綠）→ 重構，再進 code-review

## Code Review 處置（雙代理 Standards + Spec）

| 發現 | 嚴重度 | 處置 |
|---|---|---|
| `formatDetectionSummary` 硬編 `/4`，違反「遊戲數值不硬編」 | 硬 | 介面加 `cornerTotal`，由 `vision.cornerIds.length` 傳入；新增「角標 2/6」測試 |
| `opencv-loader.ts` 用 `import * as` ＋ `any`，與 spec 的 default import 不一致 | 判準 | 改回 spec 的 `import cv from "@techstark/opencv-js"`，以 Chromium 假攝影機複驗通過 |
| `analyze()` 有標記但角標不足時回 `null`，摘要會誤稱「尚未辨識到標記」 | 判準 | 改為回傳 `markers`／`players`／`corners` 統計並標記 `stable: false`；新增測試 |
| `ids.total` 的 `: ids.rows` fallback 是死碼 | 判準 | 簡化為 `ids.total()`；兩種版面由 fake cv 覆蓋 |
| `analyze` 測試只跑 `row` 版面 | 判準 | 改用 `describe.each` 同時跑 `1×N` 與 `N×1` |
| `play()` 被拒絕的分支沒有測試 | 判準 | 新增 `mockRejectedValue` 測試，確認 `start` 仍 resolve 且不留未處理 rejection |
| 工單／待辦／spec 狀態落後於實作 | 判準 | 本節更新；spec 補上「影片停在第一幀」為第三個根因 |
| `plan.md` 把歷史的 91 項改寫成 97 項 | 判準 | 改寫為「目前驗證：101 項」，明確是現況而非改寫歷史 |

## 驗證

- `pnpm test`：18 檔、101 項全綠（新增 `vision-detect`、`ui-summary` 與播放失敗測試）。
- `pnpm typecheck`、`pnpm lint`、`pnpm build`：全綠。
- `pnpm e2e`：7/7 通過。
- `pre-commit run --all-files`：全綠。
- Chromium 假攝影機＋`fixture.y4m`：摘要顯示「已辨識 7 個標記 · 角標 4/4 · 棋子 3」，
  提示「辨識到格位 7，與骰子落點不符，已忽略；請手動選格。」，console 零錯誤。
- 修正前後對照：`<video>` 原本 `paused: true, currentTime: 0`、畫面全白；
  補上 `autoPlay` ＋ `video.play()` 後才取得 7 個標記。
