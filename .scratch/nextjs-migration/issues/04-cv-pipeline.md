# 04 — CV 辨識管線移植

- Status: open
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
