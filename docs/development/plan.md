# 開發計畫 — 從原型到期末交付

## 現況（M1：可玩原型）

- [x] 專案文件重整（docs/ 分層、AGENTS.md 生成管線）
- [x] 品質閘門：pre-commit ＋ post-commit auto-push（`scripts/git-hooks/`）
- [x] 網頁原型骨架：棋盤、狀態機、GPU 結算、分級題庫、機會／命運卡、存檔
- [x] 核心邏輯測試 14 項（`node --test prototype/tests/core.test.mjs`）
- [x] 研究基礎：文獻回顧、研究設計、BibTeX（`docs/research/`）

## M2：辨識與 AR（依序執行，走 grilling → to-spec → to-tickets）

1. **棋盤角點偵測**：OpenCV.js 灰階→邊緣→四角點→透視校正；
   驗收：固定三腳架、均勻照明下，24 格定位錯誤率 < 5%。
2. **格位判定**：校正後的單應矩陣換算格位；棋子以顏色／標記比對。
   驗收：手動修正可用（點擊微調），誤判可即時救回。
3. **AR 疊合**：Three.js 依角點求透視矩陣，glTF 模型疊合算力站與特效。
   驗收：`prefers-reduced-motion` 與 WebGL 不可用時降級不破版。

## M3：內容與列印

1. 題庫擴充到 60 題（每主題 × 每級距），全部經組員查證。
2. 機會／命運卡各 12～16 張，雙面印刷版面（正面迷因、背面效果＋解析）。
3. A1／A2 紙張地圖輸出（`docs/design/` 源檔 → 印刷 PDF），霧面護貝版。

## M4：評估與交付

1. 前後測問卷（依 `docs/research/research-design.md`）。
2. 試玩影片（約 5 分鐘）與試玩紀錄。
3. 心得與期末報告書（`docs/proposal/`）。

## 工作流約定

- 每張 ticket：TDD → code-review（雙代理）→ commit（hooks 全量通過後 auto-push）。
- 詳見 `AGENTS.md` 的 Dev Workflow 章節；工單放 `.scratch/<feature>/issues/`。
