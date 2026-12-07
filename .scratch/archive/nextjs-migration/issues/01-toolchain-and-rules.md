# 01 — 工具鏈與硬規則重寫

- Status: completed
- Feature: `nextjs-migration`
- 對應 User Stories: 1、7

## 範圍

- 建立 pnpm 管理的 Next.js App Router＋TypeScript 專案骨架（`package.json`、`pnpm-lock.yaml`、`tsconfig.json`、`next.config.*`、`eslint` 設定）。
- 安裝完整測試工具鏈：Vitest＋Testing Library＋Playwright。
- 建立 `src/app`／`src/lib`／`src/components`／`src/data`／`src/tests`／`e2e/` 目錄。
- **大幅重寫** `.opencode/prompts/`：移除「純靜態／無 build／無框架」，改為 Next.js＋pnpm 為唯一框架與套件管理；保留無後端、離線、隱私、無障礙、數值集中 JSON、core 純函式等原則；重建根 `AGENTS.md`。
- pre-commit 升級：保留既有 5 項，測試命令改 `pnpm test`（`vitest run`），加入 typecheck 與 ESLint；post-commit auto-push 不變。
- 移除或標記舊 `prototype/` 的 build 相關規則（實際檔案 removal 在工單 06）。

## 驗收條件

- `pnpm install`、`pnpm dev`、`pnpm build` 可成功執行。
- `pnpm test`（Vitest）、typecheck、lint 皆可執行且通過（空專案亦可）。
- `pre-commit run --all-files` 全數通過；commit 後 auto-push 成功。
- AGENTS.md 由 fragment 生成，內容不再與 Next.js 衝突。

## 測試決策

- 以空測試驗證 Vitest／Testing Library／Playwright 三者可啟動。
- 不引入 monorepo、uv、pytest、Docker、獨立 vite 設定、Tailwind。

## 阻塞關係

- 阻塞：無。
- 被阻塞：02、04。
