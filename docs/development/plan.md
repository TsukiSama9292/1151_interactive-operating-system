# 開發計畫 — 從原型到期末交付

## 交付定位（已與開發者確認）

期末交付是 **PoC**，不是正式研究：展示「實體棋盤＋電腦視覺辨識＋即時 AR 渲染」的整合可行性。
因此**不做**前後測問卷與學習成效分析；`docs/research/` 的文件保留為文獻背景，不是必須執行的評估流程。

## 已完成（M1＋M2 PoC）

- [x] 專案文件重整（`docs/` 分層、AGENTS.md 生成管線）
- [x] 品質閘門：pre-commit ＋ post-commit auto-push（`scripts/git-hooks/`）
- [x] 網頁原型骨架：24 格棋盤、狀態機、GPU 結算、分級題庫、機會／命運卡、存檔
- [x] 研究背景文件：文獻回顧、研究設計、BibTeX（29 筆已查證文獻）
- [x] **工單 01**：ArUco 棋盤版面、棋子貼紙、合成測試夾具（本機 opencv.js（官方 4.x build，取自 docs.opencv.org））
- [x] **工單 02**：CV 定位管線（ArUco 偵測、單應映射 24 格、多幀穩定化、失敗降級）
- [x] **工單 03**：雙向整合（CV 事件→狀態機）、手動確認、滑鼠／鍵盤 fallback
- [x] **工單 04**：Three.js r180 本機載入、透明 canvas 疊合、RAF 即時渲染、棋子 3D 光環
- [x] **工單 05**：算力站 3D 模型、格位型別指示、答題／抽卡特效與跳過
- [x] **工單 06**：整合驗收、三種降級情境、文件同步與歸檔

驗證：核心＋CV＋AR 共 49 項 `node --test` 全綠；
`prototype/tests/e2e-smoke.mjs` 以明確斷言驗證五情境：假 CV 全流程、手動滑鼠／鍵盤、
無 WebGL、減少動態效果、破產結算；全部零 console 錯誤，失敗時非零退出。

## 展示流程（建議）

1. 用靜態伺服器開啟原型：`python3 -m http.server 8000 -d prototype`。
2. 印出 `prototype/assets/board-layout.svg` 與四張 `piece-*.svg` 貼紙（A3／A2，霧面護貝）。
3. 鏡頭固定在棋盤正上方；按「啟動辨識」授權攝影機。
4. 擲骰後玩家在實體棋盤移動棋子；系統連續數幀確認換格後觸發事件並在畫面即時渲染 AR。
5. 攝影機／WebGL 不可用時，直接用滑鼠或方向鍵＋Enter 選格，遊戲功能不打折。

## 工作流約定

- 每張工單走 TDD → code-review（雙代理）→ commit（hooks 全量通過後 auto-push）。
- 詳見 `AGENTS.md` 的 Dev Workflow 章節；spec 與工單已歸檔至 `.scratch/archive/cv-ar-board/`。

## 不在本次範圍

- 前後測問卷、準實驗、學習成效分析。
- 完整 60 題題庫、印刷量產版面（可作為後續延伸）。
