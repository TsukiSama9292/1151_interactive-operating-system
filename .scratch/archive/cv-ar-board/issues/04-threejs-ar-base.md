# 04 — Three.js AR 底座

- Status: completed
- Feature: `cv-ar-board`
- 對應 User Stories: 2、7、8

## 範圍

- 本機載入 Three.js；透明渲染層疊合於攝影機畫面，不遮擋既有操作。
- 依棋盤角點求棋盤姿態（投影矩陣），將 3D 座標映射回影像座標。
- 玩家棋子 3D 標記（光環／名牌）跟隨辨識到的棋子位置與玩家顏色。
- 處理無 WebGL、無攝影機、減少動態效果三種降級情境：降級路徑不破版、操作照樣可用。

## 驗收條件

- 固定俯視下，3D 標記與實體棋子位置對齊。
- 無 WebGL／無攝影機時不出現空白或當機，手動操作仍完整可玩。
- 減少動態效果設定下只更新狀態，不做位移縮放動畫。

## 測試決策

- 以合成測試夾具驗證對位；瀏覽器實測零 console 錯誤。
- AR 模組只讀取狀態，不修改遊戲狀態。

## E2E 執行紀錄（2026-12-07）

- `prototype/tests/e2e-smoke.mjs`：假 CV 全流程與手動滑鼠／鍵盤路徑皆 `errors=[]`；`arCanvas=true`、`arOverlay=true`、`arAligned=true`（canvas 與影片 bounding rect 對齊）。
- 限制：headless 環境 WebGL 可能不可用，未做像素／標記可見性斷言；3D 對位正確性由 `ar-render.test.mjs` 的非單位單應透視夾具與 letterbox 測試驗證。

## 阻塞關係

- 阻塞：02、03。
- 被阻塞：05、06。
