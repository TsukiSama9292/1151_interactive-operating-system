# 待辦清單 — full-3d-ar-board

> 追蹤 17 張工單（Revision 1：01–11；Revision 2：12–17）的 TDD／實作、
> 雙代理 code-review＋修復、commit＋auto-push。每完成一項就勾選；
> 全部完成才回報。

## 前置

- [x] 確認遠端 main：`git fetch` 後當前分支不落後，繼續在 main 之上開發
- [x] 品質閘門已配置（pre-commit、post-commit）
- [x] Spec 與 11 張工單已建立（Revision 1）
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

## Revision 2 — 方案 A 視覺升級

> 目標：把「有 3D」升級為「有質感、可上台展示的 3D」。
> 施工順序 12 → 13 → 14 → 15 → 16 → 17，每張完成都要 code-review＋修復再 commit。

- [x] Spec Revision 2（方案 A＋B／C 替補附錄）
- [x] 工單 12–17 建立並校正舊工單狀態
- [ ] 開發者確認流程
- [x] 12 全幅舞台與電影式相機
- [x] 13 素材管線與島嶼地標
- [x] 14 棋盤、代表物、骰子 PBR 材質
- [x] 15 燈光、HDRI 與後製
- [x] 16 環境動態與動作質感
- [x] 17 效能調校、驗收與文件

### 工單 12 — 全幅舞台與電影式相機

- [x] 12 TDD：建立鏡頭、跟隨、回焦、邊界夾取純函式
- [x] 12 實作：全幅舞台、HUD 浮層、建立鏡頭、OrbitControls 邊界
- [x] 12 閘門綠燈＋1600×1000／1024×768 截圖
- [x] 12 code-review（Standards＋Spec 雙代理）＋修復（浮層玻璃 token、移除固定高度裁切、回合數字維持 24px、建立鏡頭只播一次、跳過鈕時長共用常數、轉場共用 flyTo／lerpCamera、2D 棋盤不再被行動列遮住、浮層互相重疊斷言、回焦純函式測試、舞台容器測試）
- [x] 12 commit＋auto-push

### 工單 13 — 素材管線與島嶼地標

- [x] 13 manifest 與授權清單先落地（素材契約測試）
- [x] 13 實作：public/assets、GLTFLoader、三座地標、周邊裝飾、fallback
- [x] 13 閘門綠燈＋素材大小與 Docker 驗證
- [x] 13 code-review（Standards＋Spec 手動雙檢；subagent 免費額度用罄）＋修復（GLTF 投影、標籤面向相機與綠能標籤位移、碼頭與小船比例、散佈半徑淨空格位、開場改從載入完成起算與 E2E 假時鐘、沙地貼圖與圖書館模型校正、E2E 離線等待素材）
- [x] 13 commit＋auto-push

### 工單 14 — 棋盤、代表物、骰子 PBR 材質

- [x] 14 TDD：atlas 版面、品質級環境強度、代表物間距
- [x] 14 實作：倒角格磚、單張文字 atlas、釉面代表物、象牙白骰子、setEnvIntensity、dispose
- [x] 14 閘門綠燈＋1600×1000／1024×768／fallback 材質截圖
- [x] 14 code-review（Standards＋Spec 手動雙檢；subagent 免費額度用罄）＋修復（地標標籤貼圖 dispose、代表物同格間距與編號可讀、南側樹冠遮擋 GO、骰面順序確認）
- [x] 14 commit＋auto-push

### 工單 15 — 燈光、HDRI 與後製

- [x] 15 實作：HDRI／PMREM、主光陰影、色調映射、Bloom／SSAO、霧
- [x] 15 閘門綠燈＋高低品質對照截圖
- [x] 15 code-review（Standards＋Spec 雙代理）＋修復（Bloom 門檻依 HDR 實測調 2.2、PMREM 延到閒置、軟體渲染器自動降級低畫質並略過 HDRI、E2E helper 等素材就緒與頁面內聚焦避免走格窗口逾時）
- [x] 15 commit＋auto-push

### 工單 16 — 環境動態與動作質感

- [x] 16 TDD：跳過與減少動態後狀態一致
- [x] 16 實作：水面、植被、粒子、鳥群、骰子拋物線、squash & stretch
- [x] 16 閘門綠燈＋E2E（跳過、減少動態）
- [x] 16 code-review（Standards＋Spec 雙代理）＋修復（鳥群軌道依取景縮小、跳過時場景即時落定、跳過測試改頁面內完成避免窗口逾時）
- [x] 16 commit＋auto-push

### 工單 17 — 效能調校、驗收與文件

- [x] 17 TDD：`resolveQualityTier`、自適應解析度遲滯
- [x] 17 實作：品質切換、效能 overlay、預算實測
- [x] 17 截圖驗收（1600×1000、1024×768；high／low）
- [x] 17 授權清單重新核對、文件同步、standalone 啟動釐清
- [x] 17 全量閘門＋回歸
- [x] 17 code-review（Standards＋Spec 雙代理）＋修復（start 契約測試同步 standalone 入口、文件數字同步 253 項／27 情境）
- [x] 17 commit＋auto-push

## 收尾

- [x] 全部工單（01–17）完成並歸檔至 `.scratch/archive/full-3d-ar-board/`
- [ ] 合併回 main（待開發者確認成果後執行）
