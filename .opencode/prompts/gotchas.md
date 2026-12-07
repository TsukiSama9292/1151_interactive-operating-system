# Gotchas — 本專案避坑指南

Hard-won pitfalls. Internalize these before touching related code.

## 開發環境

- **先配置 hooks 再動檔**：`sh scripts/git-hooks/install.sh`。
  沒裝 pre-commit 就 commit，等於沒有任何閘門（詳見 git-hooks.md）。
- 攝影機 API 只在 `localhost`／HTTPS 可用；`file://` 開啟會得到空畫面。
  試玩一律走 `python3 -m http.server 8000 -d prototype`。
- 本機 3000 埠常被佔用，靜態伺服器用 8000。

## AGENTS.md 是生成物

- 根目錄 `AGENTS.md` 由 `bash scripts/build-agents-md.sh` 產生，
  手改會被 pre-commit 覆蓋。**只改 `.opencode/prompts/*.md`。**
- hook 重組後會暫存，本次 commit 被擋（`files were modified`）是正常流程，
  再 commit 一次即含新版。

## Mermaid 心智圖

- `tidy-tree` 版面需要 `@mermaid-js/layout-tidy-tree` 註冊；
  一般編輯器不支援時會退回預設版面——用 `docs/design/mindmap-tree.png` 即可。
- 改了 `.mmd` 要重輸 `.png`／`.svg`（指令見 commands-and-operations.md）。

## 企劃書 docx

- **絕不更動範本格式、字型、文字大小**（老師明文要求）。
- 三份 docx 只有 `docs/proposal/期末專題企劃書.docx` 是現行版；
  archive/ 兩份是歷史快照，不要拿來當基底。
- docx 內嵌圖片（心智圖、架構圖）更新後要重新插入，不會自動同步。

## 遊戲邏輯

- 數值散落硬編是最大技術債：一律走 `prototype/data/*.json`。
- 狀態機轉移只在 `core.js`；UI 模組自己改 `state.phase` 會造成
  重新整理後存檔不一致。
- 骰子隨機數要可重現（seed），否則「同題不重複」與測試都無法保證。

## Git

- `git status --short` 先看再動；工作區常有半成品，不要還原或混入。
- 不要 `git commit --no-verify`——post-commit 全量 gate 會擋下自動推送。
- 機密不進版控：`bash scripts/check-tracked-secrets.sh`（always-run）。
