# 1151 互動式系統設計 — 大富翁 AI 通識教育（AR＋教育桌遊）

結合**實體桌遊、WebCam 辨識與 AR 疊合**的 AI 通識教材。玩家圍繞同一張紙張地圖
擲骰前進，在填空格回答分級 AI 題目、抽機會／命運卡、購買算力站，以 GPU 結算勝負。
目標對象為高中、大學與非資工社會人士，呼應 SDG 4、10、12。

## 目錄

| 路徑 | 內容 |
| --- | --- |
| [docs/proposal/](docs/proposal/) | 期末專題企劃書（`archive/` 存舊版） |
| [docs/design/](docs/design/) | 心智圖、系統架構圖（源檔＋輸出圖） |
| [docs/gameplay/](docs/gameplay/) | 遊戲規則、題庫與卡片設計 |
| [docs/research/](docs/research/) | 文獻回顧、研究設計、BibTeX（**僅背景參考，本 PoC 不執行量表**） |
| [docs/development/](docs/development/) | 開發計畫與紀錄 |
| [prototype/](prototype/) | **可玩的網頁原型**（純靜態，無 build） |
| [.opencode/prompts/](.opencode/prompts/) | AGENTS.md 生成片段（勿直接改根目錄 `AGENTS.md`） |
| [.agents/skills/](.agents/skills/) | Agent 技能（grilling、to-spec、tdd、code-review…） |
| [scripts/](scripts/) | AGENTS.md 生成、檢查腳本、git hooks |

## 試玩原型

```bash
python3 -m http.server 8000 -d prototype
# 瀏覽器開 http://localhost:8000
```

- 2～4 人、7×7 外圈 24 格、GPU 經濟、分級題庫（基礎／進階／挑戰）、
  機會與命運卡、破產結算與同分裁決。
- **攝影機需 `localhost` 或 HTTPS**；未授權攝影機時可用滑鼠點選格位移動，
  遊戲功能不打折（無障礙降級路徑）。
- 核心＋CV＋AR 測試：`bash scripts/run-tests.sh`（49 項）。
- 整合 E2E：`node prototype/tests/e2e-smoke.mjs`（需先開靜態伺服器與 chromium remote debugging；斷言五情境：假 CV、手動滑鼠／鍵盤、無 WebGL、減少動態效果、破產結算；失敗時非零退出）。
- PoC 定位：ArUco 棋盤角標與棋子貼紙、OpenCV.js 辨識、Three.js 即時 AR 疊合；**不做**前後測問卷（研究文件僅為背景）。詳見 [docs/development/plan.md](docs/development/plan.md)。

## 開發工作流（每個 clone 裝一次）

```bash
uv tool install pre-commit        # 若 pre-commit 不在 PATH
sh scripts/git-hooks/install.sh   # pre-commit + post-commit（auto-push）
```

之後 `git commit` 會自動重組 `AGENTS.md` 並跑品質閘門，
**全部通過後 post-commit 才會 `git push`**。不要用 `--noverify` 繞過。
詳細流程見 [AGENTS.md](AGENTS.md) 的 Git Hooks 章節。

## 研究與文獻

- 研究文件在 `docs/research/`：文獻回顧、研究設計（RQ／前後測）、註解書目、BibTeX。
  這些是文獻背景；依開發者確認，期末 PoC 不執行前後測問卷與學習成效分析。
- 本機 Zotero MCP（`http://127.0.0.1:23120/mcp`）可查館藏與匯出 BibTeX；
  Zotero 未開啟時改用網路搜尋查證書目。
