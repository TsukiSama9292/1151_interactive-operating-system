# 待辦清單 — full-3d-ar-board

> 追蹤 11 張工單的 TDD／實作、雙代理 code-review＋修復、commit＋auto-push。
> 每完成一項就勾選；全部完成才回報。

## 前置

- [x] 確認遠端 main：`git fetch` 後當前分支不落後，繼續在 main 之上開發
- [x] 品質閘門已配置（pre-commit、post-commit）
- [x] Spec 與 11 張工單已建立
- [x] 工單 01 玩家命名與詞彙前移
- [x] 工單 02 GPU 銀行制與晶片外觀
- [x] 工單 03 撤回快照
- [x] 工單 04 3D 版位純函式 seam

## 工單 05 — 3D 主場景

- [x] 05 TDD：場景規格、無 WebGL 降級、載入狀態
- [x] 05 實作：20 格立體磚塊、中央地標、代表物、OrbitControls 邊界
- [x] 05 閘門綠燈＋1600×1000 實際截圖檢查
- [x] 05 code-review（Standards＋Spec 手動雙檢；subagent 免費額度用罄）＋修復（鍵盤格位選單、紋理釋放、色彩工具共用）
- [x] 05 commit＋auto-push

## 工單 06 — 骰子動畫與自動走格

- [x] 06 TDD：確定性骰面、走路時間軸、跳過與減少動態
- [x] 06 實作：3D 骰子翻滾、逐格跳躍、自動觸發、跳過
- [x] 06 閘門綠燈＋E2E（自動走格、跳過、減少動態、CV 落點不符）
- [x] 06 code-review（Standards＋Spec 手動雙檢；subagent 免費額度用罄）＋修復（偵測 ref 同步、動畫期間相機鈕禁用、色彩回歸 token、沿用 followCamera）
- [x] 06 commit＋auto-push

## 工單 07 — 小地圖與 2D 降級

- [x] 07 TDD：小地圖座標、點擊只檢視、WebGL 降級
- [x] 07 實作：常駐小地圖、相機飛行、2D 完整棋盤
- [x] 07 閘門綠燈＋E2E（相機前後畫面不同、存檔不變、落點才移動、無 WebGL 全流程）
- [x] 07 code-review（手動雙檢）＋修復（型別圖示抽共用、落點無障礙名稱、row/col 測試、相機移動 E2E）
- [x] 07 commit＋auto-push

## 工單 08 — 相機 AR 全幅視圖

- [x] 08 TDD：按鈕命名、權限時機、定位遺失門檻
- [x] 08 實作：全幅相機、四角錨定、落點一致才承認、關閉釋放
- [x] 08 閘門綠燈＋E2E（全幅視圖、無相機指引、假 CV 一致／不一致、重新開啟）
- [x] 08 code-review（手動雙檢）＋修復（狀態訊息去重、摘要不進 aria-live、pagehide 關鏡頭、AR 材質釋放與可重開）
- [x] 08 commit＋auto-push

## 工單 09 — HUD 與面板重設計

- [x] 09 TDD：空白看答案、禁用原因、可見文字
- [x] 09 實作：HUD、行動列、可收起紀錄、玻璃白面板
- [x] 09 閘門綠燈＋E2E
- [x] 09 code-review（Standards＋Spec 手動雙檢）＋修復（重複收起鈕、1024 名稱擠壓、toolbar 語意、空行距）
- [x] 09 commit＋auto-push

## 工單 10 — 列印素材頁

- [x] 10 TDD：四張展開圖、ArUco 10–13、GPU 30 格
- [x] 10 實作：`/print` 頁、A4 SVG、列印樣式
- [x] 10 閘門綠燈＋A4 PDF 五頁檢查（無截斷）＋1024×768 截圖
- [x] 10 code-review（Standards＋Spec 雙代理）＋修復（GPU 右欄裁切、摺線語意、剪裁虛線、尺寸集中 `src/lib/printables.ts`、棋盤格距更正 65.7mm）
- [x] 10 commit＋auto-push（7afa747）

## 工單 11 — 文件同步與全量驗收

- [x] 11 文件同步（玩法、README、設計、授權清單）
- [x] 11 截圖與 E2E 全量驗收
- [x] 11 code-review＋修復（2 個 must-fix＋vision 健壯性、截圖時機）
- [x] 11 commit＋auto-push（19c4b04，`feat/full-3d-ar-board`）
- [ ] 全部完成後合併回 main（待開發者確認成果後執行）
