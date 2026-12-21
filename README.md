# 1151 互動式系統設計 — 大富翁 AI 通識教育（AR＋教育桌遊）

結合**實體桌遊、WebCam 辨識與 AR 疊合**的 AI 通識教材。主畫面是 Three.js 立體棋盤島嶼，
2–4 位玩家輪流擲骰前進，在題目格回答分級 AI 題目（+1／+2／+3）、踩事件格增減 GPU、
抽機會／命運卡，以 GPU 結算勝負；全場固定 30 GPU 的銀行制，每人初始 3 GPU，任一人破產立即結束。
棋盤旁的小地圖可快速檢視全盤，WebGL 不可用時自動切換完整 2D 棋盤；開啟相機後以全幅 AR 視圖
把同一套 3D 內容疊在實體棋盤上。對象為高中、大學與非資工社會人士，呼應 SDG 4、10、12。
畫面品質可自動依裝置選級或手動切換高／中／低（見 [效能與畫質](docs/development/performance.md)）。

## 技術 stack

- **Next.js（App Router、TypeScript）＋ pnpm**，無後端。
- Three.js 3D 渲染與相機 AR 疊合、OpenCV.js ArUco 棋盤與代表物辨識；套件由 pnpm 本機安裝，離線可玩。
- 設計 token 集中於 `src/styles/tokens.css`。

## 目錄

| 路徑 | 內容 |
| --- | --- |
| [src/app/](src/app/) | Next.js 頁面與全域樣式（含 `/print` 列印素材頁） |
| [src/components/](src/components/) | React 元件 |
| [src/lib/](src/lib/) | 純函式核心（狀態機、CV、AR 規格、存檔） |
| [src/data/](src/data/) | 唯一資料來源 JSON |
| [src/tests/](src/tests/) | Vitest 單元／元件測試 |
| [e2e/](e2e/) | Playwright 端到端測試 |
| [docs/](docs/) | 企劃書、設計、玩法、研究、開發紀錄 |
| [.opencode/prompts/](.opencode/prompts/) | AGENTS.md 生成片段（勿直接改根目錄 `AGENTS.md`） |
| [.agents/skills/](.agents/skills/) | Agent 技能（grilling、to-spec、tdd、code-review…） |
| [scripts/](scripts/) | 檢查腳本、git hooks |

## 本機開發指令

```bash
pnpm install
pnpm run dev                 # http://localhost:3100
pnpm run dev:restart         # 停止既有 dev server 後重新啟動
pnpm run dev:stop            # 只停止 dev server
pnpm run build && pnpm start # http://localhost:3100
pnpm run test                # Vitest（371 項）
pnpm run e2e                 # Playwright（30 情境；首次先 pnpm exec playwright install chromium）
pnpm run demo:cv             # 3D 虛擬攝影機驗證真 ArUco 辨識（需系統 ffmpeg）
pnpm run typecheck && pnpm run lint
pre-commit run --all-files
```

本機 dev 與 start 都用 `3100`，同一時間只能跑一個；容器則是主機 `48080` 對應容器內固定
`3000`，兩者互不衝突。Next.js 16 的 dev lock 以專案目錄為單位（`.next/dev/lock`），
同目錄同時只能有一個 dev server；`pnpm run dev` 偵測到同專案已有健康的 server 時會直接
提示位置，不會再開第二個。要換埠可用 `DEV_PORT=3101 pnpm run dev`，但 Playwright 需另外設定
`E2E_BASE_URL=http://127.0.0.1:3101`。

## 實體配件與列印素材

主畫面右上角「列印素材」連到 `/print`，可一次印出：

- A4 彩色棋盤地圖（194mm 滿寬，1 頁）與 50cm 大圖 `board-layout` 擇一；
- 四張玩家代表物展開圖：40 mm 立方體、黏合舌 7 mm，兩張一頁，頂面 ArUco 10–13、側面顏色＋編號；
- 30 張 GPU 紙片整版：每張 30×30 mm，A4 5×6 排列，1 張 ＝ 1 GPU。

合計 4 頁 A4。請用 A4、180–200 g/m² 卡紙，彩色列印（勿選灰階）並選「實際大小（100%）」；
紙面只印圖形與沿邊虛線，說明文字僅顯示於螢幕。
棋盤列印檔為 `src/assets/board-layout.svg`／`.pdf`（50×50 cm，格距約 65.7 mm）；
尺寸與列印樣式集中在 `src/lib/printables.ts`，規則說明見
[docs/gameplay/rules.md](docs/gameplay/rules.md)。
SVG 由 `scripts/gen_board_assets.py` 依棋盤資料與整張地圖登記產生（整圖鋪滿棋盤區＋ArUco 疊加），
PDF 以 LibreOffice 轉檔重產：

```bash
python3 scripts/gen_board_assets.py
soffice --headless --norestore --convert-to pdf --outdir src/assets src/assets/board-layout.svg
```

## Docker 啟動（正式版）

只要裝了 Docker，不必在本機裝 Node 或 pnpm：

```bash
docker compose up --build -d     # 預設 http://localhost:48080
docker compose logs -f            # 看日誌
docker compose down               # 停止並移除容器
```

對外埠號由 `.env` 的 `HOST_PORT` 控制，容器內部固定 `3000`。預設內容：

```bash
# .env
HOST_PORT=48080
```
要改用其他埠，只要改 `.env`（或下指令時覆蓋），不用動 compose 或程式：

```bash
HOST_PORT=48081 docker compose up -d
```

`.env.example` 是範本、會進版控；真正的 `.env` 不會被提交。
若要對容器跑端到端驗證：`E2E_BASE_URL=http://127.0.0.1:48080 pnpm run e2e`。
容器只放執行期需要的檔案，不含 dev 依賴、測試框架與 Playwright。

## 驗證與已知限制

`pnpm run test`（371 項 Vitest）、`pnpm run e2e`（30 情境）、`pnpm run build` 與全量閘門皆為必要檢查。
E2E 涵蓋 3D 主視角、擲骰動畫與自動走格、跳過／減少動態、撤回、小地圖檢視、2D 降級、
假 CV 全流程與落點不一致手動覆蓋、相機 AR 開關與權限失敗指引、列印素材頁、
暫停與入監、2 人與 4 人破產結算（含勝者與錯題四欄斷言）與離線操作；
流程情境都有明確的流程斷言與零 console 錯誤，失敗時非零退出。
「假 CV」是 `?fakeCv=1` 測試接縫（`?fakeCvTile=<格位>` 可強制錯誤落點驗證手動確認），不是真實 ArUco 辨識。

瀏覽器端的真實 ArUco 辨識已用 3D 虛擬攝影機驗證：`pnpm run demo:cv` 會擲骰、
用 Three.js 渲染 3D 棋盤、以 Chromium 假攝影機餵入 Y4M，確認 App 同時辨識
7 個標記、完成四角定位與棋子格位映射，並依骰子點數自動移動
（詳見 [docs/development/cv-virtual-camera.md](docs/development/cv-virtual-camera.md)）。
**實體印刷棋盤與真實鏡頭尚未驗證**：紙張反光、照明、對焦、鏡頭畸變與遮擋
仍需真人與器材實測；虛擬驗證只證明程式管線正確，不代表實體環境可用。
兩個解析度的驗收截圖在 [docs/development/acceptance/](docs/development/acceptance/)：
1600×1000 與 1024×768 各涵蓋 3D 主視角、答題面板、相機 AR（虛擬攝影機、四角 4/4）
與列印素材頁，皆無橫向溢出（截圖組為升級前版本，升級後 AR 截圖步驟逾時尚未整批更新，見效能文件）。
投影 2 公尺可讀性、50 cm 實際印製與摺紙、
2 人／4 人真人實玩節奏尚未實測，屬待補手動驗收。

玩家 1–4 的 3D 代表物使用「範例人物」GLB（`AR_quartet.zip`：黃仁勳、Elon Musk、Sam Altman、
Dario Amodei），四支模型隨 repo 存在於 `public/assets/models/ar-characters/`，場景會自動以範例人物取代程序化探險員，
缺檔時沿用程序化探險員，遊戲不受影響（授權註記見 `docs/legal/asset-licenses.md`）。

## 品質閘門（每個 clone 裝一次）

```bash
uv tool install pre-commit        # 僅供安裝 pre-commit，不是專案套件管理
sh scripts/git-hooks/install.sh
```

`git commit` 會跑全量檢查；全部通過後 post-commit 才會 `git push`。不要用 `--no-verify`。

## 研究與文獻

`docs/research/` 是文獻背景；依開發者確認，本 PoC **不執行**前後測問卷與學習成效分析。
Zotero MCP 可查館藏；新增條目走 Connector API，書目先從 OpenAlex 依 DOI 查證。
