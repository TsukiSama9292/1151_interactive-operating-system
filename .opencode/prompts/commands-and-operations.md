# Commands & Operations — 操作流程與指令

Use the narrowest command set that matches the touched surface.

## 品質閘門（每個 clone 裝一次）

```bash
uv tool install pre-commit
sh scripts/git-hooks/install.sh
pre-commit run --all-files
```

## 文件

```bash
bash scripts/build-agents-md.sh          # 重建根 AGENTS.md
bash scripts/check-doc-links.sh          # 相對連結檢查
bash scripts/check-tracked-secrets.sh    # 機密掃描
```

## 原型（prototype/，純靜態）

```bash
python3 -m http.server 8000 -d prototype # 本地試玩（攝影機需 localhost/HTTPS）
```

- 無 build 步驟；改完重新整理瀏覽器即可。
- WebCam 辨識功能需要 `localhost` 或 HTTPS，直接 `file://` 開啟會被擋。

## 心智圖與架構圖

```bash
mmdc -i docs/design/mindmap-tree.mmd -o docs/design/mindmap-tree.png \
     -s 2 -b white            # 重輸心智圖（需 @mermaid-js/mermaid-cli）
mmdc -i docs/design/mindmap-tree.mmd -o docs/design/mindmap-tree.svg -b white
```

- `architecture.html` 用瀏覽器開啟後截圖／列印輸出為 `architecture.png`。

## 企劃書 docx

- 內容來源是 `docs/proposal/期末專題企劃書.docx`；用 Word/LibreOffice 編輯，
  **不動範本格式（字型、大小、表格樣式）**。
- 舊版本放 `docs/proposal/archive/`，不要覆蓋主檔。

## Verification Before Final Response

- `git status --short` ＋ 檢查相關 diff。
- 改 `.opencode/prompts/` → `bash scripts/build-agents-md.sh`。
- 改 `prototype/` → 開靜態伺服器確認無 console 錯誤。
- 改 `docs/` → `bash scripts/check-doc-links.sh`。
- 全部結束 → `pre-commit run --all-files`。
