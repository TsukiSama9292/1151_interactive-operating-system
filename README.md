# 大富翁 AI 通識教育（AR ＋ 教育桌遊）

結合**實體桌遊、WebCam 辨識與 AR 疊合**的 AI 通識教材。主畫面是 Three.js 立體棋盤島嶼，
2–4 位玩家輪流擲骰前進，在題目格回答分級 AI 題目（+1／+2／+3）、踩事件格增減 GPU、
抽機會／命運卡，以 GPU 結算勝負。全場固定 30 GPU 銀行制、每人初始 3 GPU。
任一玩家破產，或銀行沒有 GPU 可以發放，都會立即結算。對象為高中、大學與非資工背景的社會人士，呼應 SDG 4、10、12。

主畫面同時提供完整 **2D 棋盤降級**、**小地圖** 與可選的 **相機 AR 視圖**：按下「開啟相機」後，
系統以棋盤四角 ArUco 標記對位，將同一套 3D 內容疊在實體棋盤上；攝影機畫面只留在瀏覽器記憶體，
不截圖、不上傳、不寫入 `localStorage`。畫面品質可自動依裝置選級或手動切換高／中／低
（見 [效能與畫質](docs/development/performance.md)）。

![3D 主視角與 2D 棋盤小地圖](docs/development/acceptance/main-1600x1000.png)

## 核心功能

- **完整回合流程**：`WAIT_ROLL → MOVING → TRIGGER_TILE → SETTLE → 換手`，每一步都寫入存檔，
  重新整理頁面可續玩；支援最多 12 步撤回。
- **20 格 6×6 棋盤**：10 個題目格（基礎 3／進階 4／挑戰 3）、6 個事件格、機會、命運、
  監獄與 GO；30 GPU 由銀行統一撥付與回收。
- **100 題四選一題庫**：涵蓋 AI 基礎、生成式 AI、資料隱私、著作權、演算法偏見與 AI 永續六大主題；
  作答可選穩健或算力加碼，並可展開教學影片提示與答錯後複習。
- **21 張機會／命運卡**：每張只有固定 GPU 效果，沒有選項或額外危機計量表；卡面圖片缺失時仍可
  以純文字完成抽卡與結算。
- **3D 主視角與相機 AR**：立體棋盤可旋轉、縮放與跟隨代表物；相機模式支援四角定位、代表物辨識、
  虛擬骰子落點比對，以及可自由開關、旋轉與點格的 AR 3D 小窗。
- **完整列印素材**：`/print` 一次產出 A4 三頁（棋盤地圖、玩家代表物展開圖、30 張 GPU 紙片）；
  另附 50×50 cm 大圖 `board-layout.svg`／`.pdf`。
- **無障礙與隱私**：主要流程可用鍵盤操作，尊重 `prefers-reduced-motion`；WebGL 或攝影機不可用時
  改用 2D 棋盤、滑鼠、方向鍵與手動選格，遊戲可完整玩完。

## 技術架構

- **Next.js（App Router、TypeScript）＋ pnpm**，無後端、無帳號、無 Cookie 與分析追蹤。
- **Three.js** 負責 3D 場景與相機 AR 疊合；**OpenCV.js** 負責 ArUco 棋盤與代表物辨識；
  套件由 pnpm 本機安裝，遊戲載入後可離線操作。
- **純函式核心**集中在 `src/lib/`（狀態機、結算、抽題、存檔、undo、vision、AR 規格），
  不依賴 React／DOM；遊戲數值、題庫、卡片與素材清單的唯一來源是 `src/data/*.json`。
- 設計 token 集中於 `src/styles/tokens.css`，樣式不引入 Tailwind 或 CSS-in-JS。

## 專案目錄

| 路徑 | 內容 |
| --- | --- |
| [src/app/](src/app/) | Next.js App Router 頁面與全域樣式（含 `/print` 列印素材頁） |
| [src/components/](src/components/) | React 元件（3D 棋盤、面板、小地圖、列印元件） |
| [src/lib/](src/lib/) | 純函式核心（狀態機、flow、vision、AR、存檔、列印） |
| [src/data/](src/data/) | 唯一資料來源 JSON（題庫、卡片、棋盤、設定、素材 manifest） |
| [src/tests/](src/tests/) | Vitest 單元與元件測試 |
| [e2e/](e2e/) | Playwright 端到端測試 |
| [docs/](docs/) | 企劃書、設計、玩法、研究、開發紀錄與法務授權文件 |
| [.opencode/prompts/](.opencode/prompts/) | `AGENTS.md` 的生成片段（勿直接改根目錄 `AGENTS.md`） |
| [.agents/skills/](.agents/skills/) | Agent 技能文件（部分改作自 MIT 授權專案，見 [NOTICE](NOTICE)） |
| [scripts/](scripts/) | 建置輔助、素材轉檔、檢查腳本與 git hooks |

## 本機開發

需求：Node.js 22 以上（專案使用 Node 24 映像）、pnpm 10、Git。首次安裝依賴後執行開發伺服器：

```bash
pnpm install
pnpm run dev                 # http://localhost:3100
pnpm run dev:restart         # 停止既有 dev server 後重新啟動
pnpm run dev:stop            # 只停止 dev server
pnpm run build && pnpm start # 正式建置並啟動（http://localhost:3100）
pnpm run test                # Vitest（384 項）
pnpm run e2e                 # Playwright（31 情境；首次先 pnpm exec playwright install chromium）
pnpm run demo:cv             # 3D 虛擬攝影機驗證真 ArUco 辨識（需系統 ffmpeg）
pnpm run typecheck && pnpm run lint
```

本機 `dev` 與 `start` 都固定使用 `3100`，同一時間只能跑一個；Next.js 16 的 dev lock 以專案目錄
為單位（`.next/dev/lock`），`pnpm run dev` 偵測到同專案已有健康的 server 時會直接提示位置。
要換埠可用 `DEV_PORT=3101 pnpm run dev`，Playwright 則需設定
`E2E_BASE_URL=http://127.0.0.1:3101`。

### 品質閘門（每個 clone 裝一次）

```bash
uv tool install pre-commit        # 僅供安裝 pre-commit，不是專案套件管理
sh scripts/git-hooks/install.sh
pre-commit run --all-files
```

`git commit` 會執行 pre-commit 檢查；全部通過後 post-commit 才會自動 `git push`，
不要使用 `--no-verify`。

## Docker 部署（正式版）

只需要 Docker，不必在本機安裝 Node 或 pnpm：

```bash
docker compose up --build -d     # 預設 http://localhost:48080
docker compose logs -f
docker compose down
```

對外埠號由 `.env` 的 `HOST_PORT` 控制，容器內部固定 `3000`。預設內容：

```bash
# .env
HOST_PORT=48080
```

要改用其他埠，只要改 `.env` 或於指令覆蓋，例如
`HOST_PORT=48081 docker compose up -d`。`.env.example` 會進版控，真正的 `.env` 不進版控。
要對容器執行端到端驗證：

```bash
E2E_BASE_URL=http://127.0.0.1:48080 pnpm run e2e
```

映像採多階段建置，執行期只帶 standalone 輸出與 `public/`，不含開發依賴、測試框架與 Playwright。

## 列印素材

從主畫面右上角「設定」選單的「列印素材」進入 `/print`，可一次印出 A4 彩色三頁：

1. **棋盤地圖**：外框 194 mm（棋盤 166 mm，格距約 27.7 mm）的 2D 地圖與四角 ArUco 標記。
2. **玩家代表物展開圖**：12 mm 立方體、黏合舌 2.5 mm，四張同印一頁；頂面為 ArUco 10～13。
3. **GPU 紙片整版**：30 張 30×30 mm 紙片，1 張 ＝ 1 GPU，與全場 30 GPU 銀行制一致。

請用 A4、180–200 g/m² 卡紙彩色列印（勿選灰階），並選「實際大小（100%）」。
50×50 cm 大圖棋盤另見 `src/assets/board-layout.svg` 與 `.pdf`（格距約 65.7 mm），
由 `scripts/gen_board_assets.py` 依棋盤資料產生；PDF 以 LibreOffice 轉檔：

```bash
python3 scripts/gen_board_assets.py
soffice --headless --norestore --convert-to pdf --outdir src/assets src/assets/board-layout.svg
```

尺寸常數集中在 `src/lib/printables.ts`；規則與配件說明見
[docs/gameplay/rules.md](docs/gameplay/rules.md)。

## 驗證與已知限制

- `pnpm run test` 覆蓋 **384 項** Vitest；`pnpm run e2e` 覆蓋 **31 情境**（含工具鏈首頁）；
  typecheck、lint、build 與 `pre-commit run --all-files` 皆為必要檢查。
- E2E 涵蓋 3D 主視角、擲骰與自動走格、跳過／減少動態、撤回、小地圖、2D 降級、假 CV 全流程、
  相機 AR 開關與權限失敗指引、列印素材頁、暫停與入監、2 人／4 人破產結算、銀行沒有 GPU 時結算與離線操作。
- `?fakeCv=1` 是測試接縫（`?fakeCvTile=<格位>` 可強制錯誤落點以驗證手動確認），不是真實辨識。
- 真實 ArUco 辨識已用 3D 虛擬攝影機驗證：`pnpm run demo:cv` 會擲骰、以 Three.js 渲染棋盤、
  用 Chromium 假攝影機餵入 Y4M，確認 App 辨識 7 個標記、完成四角定位並依骰子點數自動移動；
  原理與重跑方式見 [虛擬攝影機驗證文件](docs/development/cv-virtual-camera.md)。
- **實體印刷棋盤與真實鏡頭已實際玩過，但尚未在各種環境完整驗證**：我們用紙棋盤、紙棋子與實物攝影機
  玩過並拍下[試玩影片](https://youtu.be/0i6Mmc57Ow8)；不同照明、鏡頭與場地還沒有逐一測試，
  反光、陰影或手部遮擋仍可能影響辨識，這時可改用手動選格或關閉相機。
- 驗收截圖位於 [docs/development/acceptance/](docs/development/acceptance/)（1600×1000 與 1024×768
  各涵蓋 3D 主視角、答題面板、虛擬攝影機 AR 與列印素材頁），由
  `pnpm run acceptance:shots` 產生。投影 2 公尺可讀性、50 cm 大圖印製與真人實玩節奏尚未全面實測。
- 玩家 1–4 的 3D 代表物使用「範例人物」GLB（`public/assets/models/ar-characters/`），
  隨專案版控供課堂造型展示；其授權狀態與替換方式見 [NOTICE](NOTICE)。

## 研究與文獻

`docs/research/` 收錄文獻回顧、研究設計與 BibTeX，作為專案背景；本 PoC **不執行**前後測問卷與
學習成效分析。

## 授權與第三方素材

- 本專案原創程式碼、測試、資料與原創文件採 **MIT License**，
  版權所有 (c) 2026 TsukiSama9292，全文見 [LICENSE](LICENSE)。
- 第三方套件、CC0 素材、改作技能與非 MIT 素材的完整清單與授權邊界見 [NOTICE](NOTICE)、
  [素材授權清單](docs/legal/asset-licenses.md) 與
  [卡牌圖片權利與來源](docs/legal/card-image-rights.md)。
- 特別注意：`public/assets/models/ar-characters/` 的範例人物 GLB 與 `public/assets/cards/`
  的 21 張迷因卡圖**不屬於 MIT 授權範圍**（僅供課堂展示，來源與替換方式見 NOTICE）；
  缺檔時遊戲會自動改用程序化代表物或純文字卡面，不影響完整流程。
- 本專案為課程期末 PoC，**不開放外部貢獻、暫不接受 PR**；歡迎依 MIT 授權自行 fork 與再利用。
