# 05 — AR 渲染與內容移植

- Status: open
- Feature: `nextjs-migration`
- 對應 User Stories: 3、4、6

## 範圍

- 移除 Three.js vendor 檔，改用 pnpm 套件；AR 引擎維持 Three.js。
- 移植 AR 對位／標記規格／場景／內容模組到 `src/lib/`：透明 canvas 疊合於影片、玩家光環、算力站模型、格位型別指示、答題／抽卡特效與跳過。
- 鏡頭失敗／無 WebGL／`prefers-reduced-motion` 降級不破版；特效圖示＋文字與跳過按鈕保留。
- 顏色仍讀 `tokens.css`；AR 模組只讀狀態、不改遊戲。

## 驗收條件

- 固定俯視下 3D 標記與棋子對齊（以合成夾具驗證投影與 letterbox）。
- 無 WebGL／無鏡頭／減少動態效果仍能玩完整局。
- 特效圖示＋文字可見、可跳過、不阻塞狀態機。
- typecheck／lint／Vitest 全過。

## 測試決策

- Testing Library 測特效文字與跳過按鈕；純函式測對位與規格。
- 不在 AR 模組直接 import 狀態機或相機模組。

## 阻塞關係

- 阻塞：03、04。
- 被阻塞：06。
