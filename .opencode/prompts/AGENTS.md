# AGENTS.md — 大富翁 AI 通識教育 期末專案 AI Instructions

> Source header for the generated root `AGENTS.md`. Do not edit the root
> directly — edit files in `.opencode/prompts/` and run
> `bash scripts/build-agents-md.sh` (the pre-commit hook does this and
> stages the result automatically).

## Quick Reference

- **Language**: Traditional Chinese for all user-facing and academic content
- **Project**: 「大富翁 AI 通識教育」— AR ＋實體桌遊的 AI 通識教材（期末專題）
- **Stack**: Next.js（App Router、TypeScript）＋ pnpm、Three.js、OpenCV.js；**無後端**
- **Repo**: GitHub `TsukiSama9292/1151_interactive-operating-system`
- **Always verify**: `git status --short` before editing

### 目錄結構

```
src/app/           Next.js App Router 頁面與全域樣式
src/components/    React 元件（棋盤、面板、按鈕）
src/lib/           純函式核心（狀態機、flow、vision、AR 規格、storage）
src/data/          唯一資料來源 JSON（題庫、卡片、棋盤、設定、視覺）
src/tests/         Vitest 單元／元件測試
e2e/               Playwright 端到端測試
docs/              企劃書、設計、玩法、研究、開發紀錄
scripts/           build-agents-md.sh、檢查腳本、git hooks
.agents/skills/    agent 技能
.opencode/prompts/ AGENTS.md 生成片段（本目錄）
.scratch/          grilling→spec→tickets 工作區（archive/ 存已完成）
```

### 常用指令

```bash
pnpm install                 # 安裝依賴（唯一套件管理）
pnpm dev                     # 本機開發伺服器（http://localhost:3100）
pnpm build && pnpm start     # 正式建置與啟動（http://localhost:3100）
pnpm test                    # Vitest 單元／元件測試
pnpm e2e                     # Playwright 端到端測試
pnpm typecheck && pnpm lint  # TypeScript／ESLint
pre-commit run --all-files   # 全量閘門
bash scripts/build-agents-md.sh
```

### 研究與文獻

- `docs/research/` 是文獻背景；本 PoC **不執行**前後測問卷與學習成效分析。
- Zotero MCP（`http://127.0.0.1:23120/mcp`）可查館藏；新增條目走 Connector API
  （`127.0.0.1:23119/connector/saveItems`），書目先從 OpenAlex 依 DOI 查證。

### Hard rule：先配置好品質閘門，才能開始行動

任何修改檔案／提交的任務開始前，AI 必須先確認（缺了就先補上，再動手）：

1. `.pre-commit-config.yaml` 存在；
2. `.git/hooks/pre-commit` 已安裝（`pre-commit install`）；
3. `.git/hooks/post-commit` 已由 `sh scripts/git-hooks/install.sh` 安裝。

未完成就直接改檔＝違反本專案規範。使用者明確說「跳過 hooks」才可略過。

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
