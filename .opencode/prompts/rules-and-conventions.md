# Rules & Conventions — 本專案強制性規範

You are working in the 大富翁 AI 通識教育 期末專案 repository. These are HARD
rules that must be followed on every change. If a rule blocks you, stop and
ask rather than breaking it.

## 前置：先配置品質閘門（每次任務的第一步）

在修改任何檔案之前，先確認（缺了就先補，補完才能行動）：

```bash
test -f .pre-commit-config.yaml
test -x .git/hooks/pre-commit || pre-commit install
test -x .git/hooks/post-commit || sh scripts/git-hooks/install.sh
```

若 `pre-commit` 不在 PATH：用 `uv tool install pre-commit` 安裝（僅供安裝 pre-commit，非套件管理），再重跑安裝腳本。
**沒做到這三件事就開始改檔＝違反規範。** 使用者明確說「跳過 hooks」才可略過。

## Project Context

- 使用繁體中文撰寫所有文件、註解說明與使用者可見文字。
- 框架是 **Next.js App Router ＋ TypeScript**，**唯一套件管理是 pnpm**；
  不得引入第二個框架、monorepo、後端或獨立打包工具。
- 無後端、無帳號、無資料庫；OpenCV.js／Three.js 由 pnpm 安裝，離線時可本機執行。
- 企劃書 docx 的格式、字型、文字大小由老師範本決定，**不改範本格式**。

## Git Workflow

- 動手前先 `git status --short`；不要還原或混入他人半成品。
- 提交走 `git commit`（hooks 會重組 AGENTS.md 並跑全量檢查）；**不要用 `--no-verify`**。
- 分支：`main` 為主線；新功能開 `feat/<slug>`，完成後併回 main。
- post-commit 在全量 gate 通過後自動 push；失敗只跳過 push，不撤銷 commit。

## 文件規範

- Markdown 一律 LF、無行尾空白；標題層級不跳級；相對連結必須存在。
- 研究引用只寫查證過的，同步 `docs/research/references.bib`。
- 研究文件僅背景，本 PoC 不執行前後測問卷。

## 程式碼規範

- 先看最接近的既有模組，延伸既有模式，不平行造一套。
- 核心純函式集中在 `src/lib/`，**不 import React／DOM／相機**。
- 遊戲規則數值（GPU、價格、題目分級）以 `src/data/*.json` 為唯一來源。
- 不聲稱某功能完成而不跑對應檢查；沒跑的要明講。

## Verification Before Final Response

- `git status --short` ＋ 檢查相關 diff。
- 改 `.opencode/prompts/` → `bash scripts/build-agents-md.sh`。
- 改 `src/` → `pnpm test`、`pnpm typecheck`、`pnpm lint`；改 E2E → `pnpm e2e`。
- 改 `docs/` → `bash scripts/check-doc-links.sh`。
- 全部結束 → `pre-commit run --all-files`。
