# 04 — CV 辨識管線移植

- Status: completed（真實多標記辨識依工單 02 決策留待工單 06 瀏覽器端驗證）
- Feature: `nextjs-migration`
- 對應 User Stories: 1、2、6

## 範圍

- 移除 `vendor/`，改用 pnpm 的 OpenCV.js 套件；查證 npm 版具備 `aruco_ArucoDetector`、`getPredefinedDictionary`、`calib3d` 等 API。
- 移植 `vision.ts`：ArUco 偵測、ID 分類、單應映射 24 格、多幀穩定化、失敗降級。
- 移植合成夾具與測試（含透視、24 格穷举、遮擋、光線變化）到 Vitest。
- 鏡頭生命週期留在前端模組：僅使用者點擊後索取權限、停止時釋放 track、畫面不離開瀏覽器。

## 驗收條件

- npm 版 OpenCV.js 從合成夾具讀到標記 ID `[0,1,2,3,10,11,12]`，並映射到格位 `[7,13,20]`。
- 透視／遮擋／光線／空畫面情境皆通過；失敗回 null 且不拋未處理例外。
- `vendor/` 已移除；離線時套件已本機安裝可執行。

## 測試決策

- 先查證 npm 套件 API 再搬 code；若 API 不相容，停在 grilling 回報，不擅自降級功能。
- Vitest 測試不得依賴外部網路或實體攝影機。

## 阻塞關係

- 阻塞：01、02。
- 被阻塞：05、06。

## Code Review 處置（雙代理 Standards + Spec）

### Standards 軸

| 發現 | 嚴重度 | 處置 |
|---|---|---|
| `start()` 在 `await getUserMedia` 前無 in-flight guard，連續點擊會產生第二條未釋放的 stream | 硬 | 新增 `startPromise` + `startGeneration`；遲到的 stream 立即 `stop()`；`loadOpenCV` 失敗後清空快取可重試 |
| `next.config.ts` 把 `fs/path/crypto` 全設為 `false`，影響範圍過大 | 判斷 | 縮到僅 `fs: false`（錯誤只來自 `require("fs")`），build 仍通過 |
| 權限拒絕訊息缺「請允許攝影機」 | 判斷 | 補上 |
| `cvStatus` 在擲骰列與 AR 面板重複（皆有 `role="status"` 語意） | 判斷 | 移除面板內重複的 `<p>`，只剩一處 `aria-live` |
| 清理邏輯散落三處、假辨識骰點公式重複、inline `{id,tile}` 型別 | 判斷 | 抽 `cleanupDetection()`、`core.expectedTile()`、`DetectedTile` 型別 |

### Spec 軸

| 發現 | 處置 |
|---|---|
| 驗收條件「npm 版從合成夾具讀到 7 個 ID 並映射到 [7,13,20]」未達成 | **如實記錄，不宣稱完成**：Node `@techstark/opencv-js@5.0.0-release.1` 對多標記影像只回 1 筆（實測 id `2`）；依工單 02／spec 的 Testing Decisions，真實多標記辨識改由工單 06 Playwright 瀏覽器端驗證。本工單驗證 API Surface 與純映射／穩定化邏輯 |
| 限制未寫入本工單 | 本節即記錄；spec.md 亦已如實記載 |
| 光線變化測試未移植 | 補「中心等比縮放＋平移後仍映射到 [7,13,20]」測試 |
| API 查證缺 `getPredefinedDictionary`／`calib3d` | 補進 API 測試；實測 npm 5.0 **沒有** `cv.calib3d` 命名空間，改以等價的 `findHomography` 驗證（本專案單應矩陣為純 JS 實作，不依賴它） |
| `three` 依賴尚未加入但 `vendor/three.*` 已刪 | 屬工單 05 範圍，該工單會用 pnpm 安裝 Three.js；AR canvas 目前為空殼，真正渲染在工單 05 接上 |

### 驗證

`pnpm test` 13 檔／78 項、`pnpm typecheck`、`pnpm lint`、`pnpm build` 全綠；`prototype/vendor/`（13 MB）已移除。
