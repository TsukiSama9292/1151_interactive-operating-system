# 04 — 可列印棋盤與摺紙棋子（6×6 版面幾何）

- Status: completed
- Feature: `gpu-20-tile-board`
- 對應 User Stories: 10、11

## 範圍

- 重產 `src/assets/board-layout.svg` 為 6×6 外圈 20 格版面（保留路徑與 `data-tile-index` 標記慣例，供測試與 cv-demo 引用）：
  - 方向與 `board.json` 一致：右下 GO、index 沿下邊向左→左邊向上→上邊向右→右邊向下；每格標型別文字（題目難度／事件效果／角落名），不只靠顏色。
  - 中央放簡化版 AI 晶片島向量圖（可與工單 03 的螢幕資產同源或共用母版，但列印版需線條清楚、墨量可控）；紙面配色以列印友善為準（避免大面積深色吃墨、避免反光亮面設計）。
  - 棋盤外框四角配置 ArUco 角標 ID 0–3（`DICT_4X4_50`），位置在格位之外、完整不被裁切，四邊留白利於裁切與對位。
  - 版面以 50×50cm 為輸出目標：SVG 根節點標示實體尺寸（`width`／`height` 以 mm/cm 表示），viewBox 維持座標系供幾何引用；同步產出 `src/assets/board-layout.pdf`（用本機既有工具轉檔，不新增套件依賴；若環境無工具，須回報並以 SVG 為準，不得假裝交付 PDF）。
- 重產四顆摺紙棋子模板 `src/assets/piece-10.svg` ～ `piece-13.svg`：展開圖含摺線、頂面 ArUco ID 10–13（完整、不裁切）、側面角色名＋顏色；摺好後頂面約 4–5cm 見方，俯視可完整辨識。保留既有檔名路徑，測試引用不變。
- 定版 `src/data/vision.json` 幾何（與上列版面座標一致）：
  - 維持 `dictionary: DICT_4X4_50`、`cornerIds: [0,1,2,3]`、`playerIds: [10,11,12,13]`、`minStableFrames: 3`；
  - 新增 `size: 6`（供工單 05 的格位映射推得邊長）；
  - 更新 `cornerReference`（四角標中心在版面座標）、`boardOrigin`（格位網格左上角）、`cell`（單格邊長）。
- 重產合成測試夾具：`src/assets/fixture-board.png`／`fixture-board.gray`、`src/data/fixture.json`、`src/data/fixture-detection.json` 改為 6×6 俯視合成畫面（含四角標與至少兩枚棋子於已知格位），golden 偵測結果與夾具宣告一致，供工單 05 與既有 ArUco 測試使用。
- 更新 `src/tests/aruco-layout.test.ts`、`aruco-detect.test.ts` 的期望：版面有 20 個 `data-tile-index` 且標籤與 `board.json` 逐格對應、角標 ID 0–3 齊全、棋子四檔 ID 10–13 齊全、夾具偵測結果與 `vision.json` 幾何自洽。

## 驗收條件

- 列印棋盤展開尺寸 50×50cm，20 格與四角標完整；以 A4 縮印預覽不缺格、不裁角標（縮印僅供預覽，不作正式對位依據）。
- 四顆棋子展開圖可摺成立體頂面貼標記者，頂面 ArUco 在摺合後不被側面遮擋。
- `vision.json` 幾何與 SVG 座標逐項對應，合成夾具內的角標／棋子經單應映射後落在預期格位（映射函式本體在工單 05，本工單以夾具宣告與版面座標交叉核對）。
- 測試引用路徑不變（`assets/board-layout.svg`、`assets/piece-*.svg`），離線可讀、无外部資源。

## 測試決策

- 以自動測試驗證結構（格數、標籤對應、ID 齊全、座標自洽），以人工展開摺紙驗證可摺性（附件完成條件：實際摺一顆並回報）。
- 實際大圖輸出與鏡頭辨識列入工單 06 手動驗收；本工單不宣稱已物理印製。

## 阻塞關係

- 阻塞：01。
- 被阻塞：05（AR 整合）。

## 修補紀錄（feat 分支 review）

- `board-layout.pdf` 原為點陣轉檔（850pt/12MB），已以 LibreOffice 向量重產（1418pt≈500mm/35KB）。
- `gen_board_assets.py` 的題目獎勵標籤改讀 `config.json` 的 `questionReward`；PDF 轉檔說明改述工具。
