# Commands & Operations — 操作流程與指令

Use the narrowest command set that matches the touched surface.

## 品質閘門（每個 clone 裝一次）

```bash
pnpm install
uv tool install pre-commit  # 僅供安裝 pre-commit，非套件管理
sh scripts/git-hooks/install.sh
pre-commit run --all-files
```

## 開發與建置

```bash
pnpm dev                 # 開發伺服器：http://localhost:3100
pnpm dev:restart         # 停止既有 dev server 後重新啟動
pnpm dev:stop            # 只停止 dev server
pnpm build && pnpm start # 建置與正式啟動（http://localhost:3100）
pnpm test                # Vitest（單元＋元件）
pnpm e2e                 # Playwright 端到端
pnpm typecheck           # tsc --noEmit
pnpm lint                # ESLint
```

- Next.js 無 build 步驟以外的打包指令；不用 vite CLI、webpack CLI。
- 首次跑 E2E 需 `pnpm exec playwright install chromium`。
- 本機 dev 與 `pnpm start` 都固定 `3100`，同一時間只能跑一個。
  Next.js 16 的 dev lock 以專案目錄為單位
  （`.next/dev/lock`），同目錄同時只能有一個 dev server；`pnpm dev` 已有
  lock 偵測，重複執行會提示既有 server，要重啟用 `pnpm dev:restart`，
  不要直接再開第二個 `next dev`。臨時換埠用 `DEV_PORT=3101 pnpm dev`。

## 文件

```bash
bash scripts/build-agents-md.sh
bash scripts/check-doc-links.sh
bash scripts/check-tracked-secrets.sh
```

## 企劃書 docx

- 內容只改 `docs/proposal/期末專題企劃書.md`，再執行 `uv run scripts/build_proposal_docx.py`
  由原始範本重新產生同資料夾的 `期末專題企劃書.docx` 與 `期末專題企劃書.pdf`；**不手改這兩個輸出檔**。
- 原始範本 `docs/proposal/archive/期末專題企劃書_原始範本.docx` 唯讀，腳本以 SHA-256 鎖定；
  舊版一律查 git 歷史，不另存副本。
- 輸出 PDF 需要 LibreOffice 與標楷體；只要 docx 可加 `--no-pdf`。
- **不改老師範本格式（字型、大小、表格樣式）**，只增刪內容與圖片。

## Verification Before Final Response

- `git status --short` ＋ 檢查相關 diff。
- 改 prompts → `bash scripts/build-agents-md.sh`。
- 改 `src/` → `pnpm test`／`pnpm typecheck`／`pnpm lint`；改 E2E → `pnpm e2e`。
- 全部結束 → `pre-commit run --all-files`。
