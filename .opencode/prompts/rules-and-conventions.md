# Rules & Conventions — 本專案強制性規範

You are working in the 大富翁 AI 通識教育 期末專案 repository. These are HARD
rules that must be followed on every change. If a rule blocks you, stop and
ask rather than breaking it.

## 前置：先配置品質閘門（每次任務的第一步）

在修改任何檔案之前，先確認（缺了就先補，補完才能行動）：

```bash
test -f .pre-commit-config.yaml                 # 1. 設定檔存在
test -x .git/hooks/pre-commit || pre-commit install   # 2. pre-commit 已裝
test -x .git/hooks/post-commit || sh scripts/git-hooks/install.sh  # 3. auto-push hook 已裝
```

若 `pre-commit` 不在 PATH：`uv tool install pre-commit` 後重跑安裝腳本。
**沒做到這三件事就開始改檔＝違反規範。** 使用者明確說「跳過 hooks」才可略過。

## Project Context

- 使用繁體中文撰寫所有文件、註解說明與使用者可見文字。
- 這是純靜態專案：**不引入 build 依賴**（無 npm、無 bundler、無框架）。
  原型用原生 HTML/CSS/JS，可直接以靜態伺服器開啟。
- 企劃書 docx 的格式、字型、文字大小由老師範本決定，**不改範本格式**；
  只增刪內容文字與圖片。

## Git Workflow

- 動手前先 `git status --short`；工作區常有進行中的半成品，不要還原或混入。
- 提交走 `git commit`（hooks 會重組 AGENTS.md 並暫存）；**不要用 `--no-verify`**
  —— post-commit 全量檢查一樣會擋下自動推送，只會留下推不出去的 commit。
- 分支：`main` 為主線；新功能開 `feat/<slug>`，完成後併回 main。

## 文件規範

- Markdown 一律 LF、無行尾空白；標題層級不跳級。
- 相對連結必須真實存在（`scripts/check-doc-links.sh` 會擋）。
- 圖檔源檔（`.mmd` / `.html`）與輸出圖（`.png` / `.svg`）同放 `docs/design/`，
  改了源檔就要重輸出圖。
- 研究引用：書目只寫查證過的，同步到 `docs/research/references.bib`。

## 程式碼規範（prototype/）

- 先看最接近的既有模組，延伸既有模式，不平行造一套。
- 不為小功能引入新函式庫；3D 用 Three.js、影像用 OpenCV.js 均為既有技術選型。
- 遊戲規則的數值（GPU、價格、題目分級）以 `prototype/data/*.json` 為唯一來源，
  不在程式碼裡硬編魔法數字。
- 不聲稱某功能「完成」而不跑對應檢查；沒跑的檢查要明講。

## Verification Before Final Response

- `git status --short` ＋ 檢查相關 diff。
- 改了 `.opencode/prompts/`：跑 `bash scripts/build-agents-md.sh`。
- 改了 `prototype/`：`python3 -m http.server 8000 -d prototype` 開起來確認無 console 錯誤。
- 改了 `docs/`：跑 `bash scripts/check-doc-links.sh`。
- 最後 `pre-commit run --all-files`。
