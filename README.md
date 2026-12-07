# 1151 互動式系統設計 — 大富翁 AI 通識教育（AR＋教育桌遊）

結合**實體桌遊、WebCam 辨識與 AR 疊合**的 AI 通識教材。玩家圍繞同一張紙張地圖
擲骰前進，在填空格回答分級 AI 題目、抽機會／命運卡、購買算力站，以 GPU 結算勝負。
對象為高中、大學與非資工社會人士，呼應 SDG 4、10、12。

## 技術 stack

- **Next.js（App Router、TypeScript）＋ pnpm**，無後端。
- Three.js 即時 AR、OpenCV.js 拍攝棋盤與棋子辨識；套件由 pnpm 本機安裝，離線可玩。
- 設計 token 集中於 `src/styles/tokens.css`。

## 目錄

| 路徑 | 內容 |
| --- | --- |
| [src/app/](src/app/) | Next.js 頁面與全域樣式 |
| [src/components/](src/components/) | React 元件 |
| [src/lib/](src/lib/) | 純函式核心（狀態機、CV、AR 規格、存檔） |
| [src/data/](src/data/) | 唯一資料來源 JSON |
| [src/tests/](src/tests/) | Vitest 單元／元件測試 |
| [e2e/](e2e/) | Playwright 端到端測試 |
| [docs/](docs/) | 企劃書、設計、玩法、研究、開發紀錄 |
| [.opencode/prompts/](.opencode/prompts/) | AGENTS.md 生成片段（勿直接改根目錄 `AGENTS.md`） |
| [.agents/skills/](.agents/skills/) | Agent 技能（grilling、to-spec、tdd、code-review…） |
| [scripts/](scripts/) | 檢查腳本、git hooks |

## 開發指令

```bash
pnpm install
pnpm dev                 # http://localhost:3000
pnpm build && pnpm start
pnpm test                # Vitest
pnpm e2e                 # Playwright（首次先 pnpm exec playwright install chromium）
pnpm typecheck && pnpm lint
pre-commit run --all-files
```

## 驗證與已知限制

`pnpm test`（82 項 Vitest）、`pnpm e2e`（Playwright 六情境）與 `pnpm build` 皆為必要檢查。
E2E 涵蓋假 CV 全流程、滑鼠／鍵盤手動選格、無 WebGL、減少動態效果、破產結算與離線操作；
流程情境都有明確的流程斷言與零 console 錯誤，失敗時非零退出。
「假 CV」是 `?fakeCv=1` 測試接縫，不是真實 ArUco 辨識。

npm 版 `@techstark/opencv-js@5.0.0-release.1` 在 Node 對多標記影像只回傳 1 筆；
Vitest 以 `src/data/fixture-detection.json` 的宣告參考值驗證純映射／穩定化邏輯。
**真實多標記辨識尚未在瀏覽器端驗證**，此限制如實記錄，不宣稱已完全取代官方 4.x build。

## 品質閘門（每個 clone 裝一次）

```bash
uv tool install pre-commit        # 僅供安裝 pre-commit，不是專案套件管理
sh scripts/git-hooks/install.sh
```

`git commit` 會跑全量檢查；全部通過後 post-commit 才會 `git push`。不要用 `--no-verify`。

## 研究與文獻

`docs/research/` 是文獻背景；依開發者確認，本 PoC **不執行**前後測問卷與學習成效分析。
Zotero MCP 可查館藏；新增條目走 Connector API，書目先從 OpenAlex 依 DOI 查證。
