# 05 — AR 6×6 整合與簡化 3D 疊合

- Status: completed
- Feature: `gpu-20-tile-board`
- 對應 User Stories: 9、10

## 範圍

- 改 `src/lib/vision.ts` 的 `tileIndexFromCell(row, col)` 與 `mapToTiles`：
  - 邊長由 `vision.json` 的 `size`（6）推得，不再硬編 7×7／24 格；映射為新方向：index 0 在右下（row 5、col 5），沿下邊向左→左邊向上→上邊向右→右邊向下，共 20 格；內圈與越界回 `null`。
  - `classifyMarkers`（角標 0–3、棋子 10–13 以 ID 排序）、單應矩陣、影像投影、多幀穩定化（`minStableFrames`）邏輯不變，只換幾何輸入。
- 改 `src/lib/ar-content.ts`、`src/lib/ar-render.ts`、`src/lib/ar-scene.ts` 為簡化疊合：
  - 移除算力站 3D 模型、`StationPanel` 對應內容與任何 glTF／外部模型載入（維持程式幾何產生、離線可用）。
  - 只保留三種疊合：當前格光環（位置由新 `ringCell` 推得）、GPU 數值牌（當前玩家的 GPU 數字）、當前玩家提示（回合橫幅錨點）。格位型別只以光環顏色＋文字標籤區分，不做 20 格 3D 模型、不做整張 3D 棋盤。
  - 動畫尊重 `prefers-reduced-motion: reduce`：reduced 時光環靜態顯示、不脈衝；特效可跳過、不阻塞狀態機；無 WebGL 時整個 AR 面板降級為文字狀態，不影響遊戲。
- 組裝 `src/components/Game.tsx` 的 AR 面板與 `src/lib/flow.ts`：
  - CV 路徑維持「落點必須等於骰子預期落點」；不符時忽略該幀並在狀態列提示，以手動確認（可指定任意格）覆蓋，沿用既有 `applyDetectedMove` 與手動選格。
  - 攝影機只在按「啟動辨識」時取得；關閉或離開時停止 tracks；權限被拒／無裝置時顯示繁中指引並保留滑鼠／鍵盤完整路徑。畫面不截圖、不上傳、不寫檔。
  - AR 疊合座標以工單 04 定版的 `vision.json` 幾何與工單 03 的螢幕格位為準，兩者 index 對齊同一張 20 格表。
- 同步 `scripts/cv-demo/scene.js`：載入新版 `board-layout.svg` 與 `piece-*.svg` 路徑不變即可，但模型／光環邏輯須與簡化版一致（無算力站模型殘留）；若 demo 內有 24 格硬編座標，一併改為讀取幾何。
- 更新測試：`vision.test.ts`（20 格逐格映射、內圈 null、四角不足回 null）、`vision-detect.test.ts`／`aruco-detect.test.ts`（新夾具偵測與映射）、`flow.test.ts`（骰子一致性含繞圈回到 GO 不給獎勵）、`ar-content.test.ts`／`ar-render.test.ts`／`ar-scene.test.ts`（簡化內容形狀、reduced-motion、無 WebGL 降級）。

## 驗收條件

- 合成夾具上：四角標＋棋子可偵測，單應映射把棋子中心映到正確的 20 格 index（至少涵蓋四邊各一格與四角）。
- 骰子落點與辨識落點不一致時不觸發、手動確認可覆蓋；連續幀不一致不誤觸發。
- AR 只出現光環／GPU 數值牌／當前玩家提示；repo 內無 glTF 載入、無算力站 3D 模型程式殘留。
- 無攝影機、拒絕權限、無 WebGL、`prefers-reduced-motion` 四情境下，遊戲仍可完整進行且有明確提示。
- `pnpm test` 相關測試全綠，瀏覽器手動驗證零 console 錯誤（正式 E2E 在工單 06）。

## 測試決策

- 純映射邏輯以 Vitest golden 夾具測（依既有 npm 版 OpenCV.js 多標記限制，真实瀏覽器辨識留工單 06 Playwright 驗證，不得在工單內宣稱已實測）。
- `tileIndexFromCell` 以 6×6 全部位置參數化測試，避免邊界 off-by-one。
- 不變動攝影機權限邊界測試期望（`camera.test.ts`），僅在文案涉舊規則時同步。

## 阻塞關係

- 阻塞：02、03、04。
- 被阻塞：06（E2E 與完整驗收）。
