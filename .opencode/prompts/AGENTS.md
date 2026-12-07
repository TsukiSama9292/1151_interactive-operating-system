# AGENTS.md — 大富翁 AI 通識教育 期末專案 AI Instructions

> Source header for the generated root `AGENTS.md`. Do not edit the root
> directly — edit files in `.opencode/prompts/` and run
> `bash scripts/build-agents-md.sh` (the pre-commit hook does this and
> stages the result automatically).

## Quick Reference

- **Language**: Traditional Chinese for all user-facing and academic content
- **Project**: 「大富翁 AI 通識教育」— AR ＋實體桌遊的 AI 通識教材（期末專題）
- **Stack**: static web prototype（HTML/CSS/JS + Three.js + OpenCV.js），無後端
- **Repo**: GitHub `TsukiSama9292/1151_interactive-operating-system`
- **Always verify**: `git status --short` before editing

### 目錄結構

```
docs/proposal/    企劃書 docx（archive/ 存放舊版本）
docs/design/      心智圖、系統架構圖（.mmd/.png/.svg/.html 源檔）
docs/gameplay/    遊戲規則、題庫設計、卡片設計
docs/research/    文獻回顧、研究設計、BibTeX（研究價值基礎）
docs/development/ 開發計畫與紀錄
prototype/        可玩的網頁原型（純靜態，可直接開啟）
scripts/          build-agents-md.sh、檢查腳本、git hooks
.agents/skills/   agent 技能（grilling / to-spec / to-tickets / tdd / code-review …）
.opencode/prompts/ AGENTS.md 各組成片段（本目錄）
```

### 常用指令

```bash
bash scripts/build-agents-md.sh      # 重建根 AGENTS.md（冪等）
bash scripts/git-hooks/install.sh    # 每個 clone 裝一次 hooks
pre-commit run --all-files           # 全量閘門
python3 -m http.server 8000 -d prototype   # 本地試玩原型
```

### 研究與文獻

- Zotero MCP（`http://127.0.0.1:23120/mcp`）可用：查館藏、全文、語意搜尋、匯出 BibTeX
  （`export_bibliography`）。連不上代表 Zotero 沒開，先提醒使用者啟動。
- 引用一律先查證再寫入 `docs/research/references.bib`；不確定的書目不要寫。

### Hard rule：先配置好品質閘門，才能開始行動

任何修改檔案／提交的任務開始前，AI 必須先確認（缺了就先補上，再動手）：

1. `.pre-commit-config.yaml` 存在且可執行；
2. `pre-commit install` 已跑過（`.git/hooks/pre-commit` 存在）；
3. `.git/hooks/post-commit` 已由 `sh scripts/git-hooks/install.sh` 安裝。

未完成以上配置就直接改檔＝違反本專案規範。
