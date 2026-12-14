# Gotchas — 本專案避坑指南

Hard-won pitfalls. Internalize these before touching related code.

## 開發環境

- **先配置 hooks 再動檔**：`sh scripts/git-hooks/install.sh`。
  沒裝 pre-commit 就 commit，等於沒有任何閘門。
- 唯一套件管理是 **pnpm**；不要混用 npm／yarn 或手動塞 vendor 檔。
  （唯一例外：Draco 解碼器三檔在 `public/assets/vendor/draco/`，自 three.js 範例複製並進版控，
  保證離線與容器執行期無 CDN 依賴；授權見 `docs/legal/asset-licenses.md`。新增其他 vendor 檔須比照記錄。）
- Next.js 用 `pnpm dev`（localhost:3100）；不要再開 `python3 -m http.server`。
- 同一個專案目錄只能有一個 `next dev`（`.next/dev/lock`，與埠號無關）。
  重複啟動會 exit 1；用 `pnpm dev:restart` 重啟、`pnpm dev:stop` 停止。
- `pnpm dev` 與 `pnpm start` 都固定 `3100`，同一時間只能跑一個。
- `pnpm build` 會改寫 `tsconfig.json` 的 `include`（加 `.next/dev/types`），屬正常。
- `next dev` 會把 `next-env.d.ts` 的 import 指向 `.next/dev/types`，`next build`
  會改回 `.next/types`；兩者都是生成物，不要手改。
- 套件 peer 衝突：Next 16 的 ESLint 外掛與 TypeScript 7／ESLint 10 不相容，
  用 TypeScript 5.9／ESLint 9。

## AGENTS.md 是生成物

- 根目錄 `AGENTS.md` 由 `bash scripts/build-agents-md.sh` 產生；
  手改會被 pre-commit 覆蓋。**只改 `.opencode/prompts/*.md`。**

## Next.js / React

- 使用 `window`／`document`／`localStorage`／`getUserMedia` 的元件要 `'use client'`。
- SSR 期間不可讀 localStorage 或索取攝影機；放在 effect／事件處理裡。
- CSS 的設計 token 只有一份（`src/styles/tokens.css`），由 layout 的全域樣式引入。
- 不引入 Tailwind／CSS-in-JS；不引入第二個打包工具。

## 遊戲邏輯

- 數值散落硬編是最大技術債：一律走 `src/data/*.json`。
- 狀態機轉移只在 `src/lib/core.ts`；UI 自己改 phase 會造成存檔不一致。
- 骰子與抽題用可重現的 `rngSeed`，否則「同題不重複」與測試都無法保證。
- CV 路徑要比對骰子落點；手動覆蓋才允許任意格。

## 測試

- `pnpm test` 是 Vitest；需要 DOM 的測試檔加 `// @vitest-environment jsdom`。
- `pnpm e2e` 是 Playwright；首次需 `pnpm exec playwright install chromium`。
- E2E 必須有明確斷言與非零退出，不可只印 JSON。

## Git

- `git status --short` 先看再動；不要還原或混入半成品。
- 不要 `git commit --no-verify`——post-commit 全量 gate 會擋下自動推送。
- 機密不進版控：`bash scripts/check-tracked-secrets.sh`（always-run）。
