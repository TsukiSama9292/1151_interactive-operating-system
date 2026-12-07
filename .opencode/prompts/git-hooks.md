# Git Hooks — commit → gate → push 流程

每次 `git commit` 都會跑 gate，`git push` 由 post-commit hook 在全量
通過後自動做。不要用 `--no-verify` 繞過：post-commit 的全量檢查一樣
會擋下自動推送，只會留下一個推不出去的 commit。

## 開工前先配置（硬規則）

每個 clone 要裝一次 hooks，**未配置前不得開始修改檔案**：

```bash
uv tool install pre-commit  # 僅供安裝 pre-commit，非套件管理
sh scripts/git-hooks/install.sh   # 裝 pre-commit + post-commit
```

驗證：`ls .git/hooks/pre-commit .git/hooks/post-commit` 兩檔都在。

## pre-commit（`.pre-commit-config.yaml`，追蹤中）

1. **`build-agents-md`**：`bash scripts/build-agents-md.sh` 重組根 AGENTS.md 並暫存。
   根目錄檔是生成物，手改會被覆蓋——只改 fragments。
2. **`markdown-trailing-space`**：Markdown 不得有行尾空白。
3. **`doc-links`**：`docs/` 與 `README.md` 的相對連結必須存在（改 `AGENTS.md` 亦會觸發，但實際掃描範圍仍為 `docs/` 與 `README.md`）。
4. **`src-tests`**：改 `src/` 或套件與設定檔時跑 `pnpm test`（Vitest）、`pnpm typecheck`、`pnpm lint`；**不跑 E2E**，改 `e2e/` 請手動 `pnpm e2e`。
5. **`secrets`**：無 `files:` 過濾，每次提交必跑。

## post-commit（自動推送）

- 實際生效檔是 `.git/hooks/post-commit`（各 clone 本地，不進版控）；
  追蹤中的 source of truth 是 `scripts/git-hooks/post-commit.sh`。
- 行為：跑 `pre-commit run --all-files` 全量 gate，exit 0 才 `git push`；
  失敗只跳過推送，不會撤銷 commit。
- 不推送測試：`AUTO_PUSH_DRY_RUN=1 sh .git/hooks/post-commit`。

## 常用手動指令

```bash
bash scripts/build-agents-md.sh
bash scripts/check-doc-links.sh
bash scripts/check-tracked-secrets.sh
pre-commit run --all-files
git status --short
```
