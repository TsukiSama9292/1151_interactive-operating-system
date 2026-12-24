# 開發計畫 — 從原型到期末交付

## 交付定位（已與開發者確認）

期末交付是 **PoC**，不是正式研究：展示「實體棋盤＋電腦視覺辨識＋即時 AR 渲染」的整合可行性。
因此**不做**前後測問卷與學習成效分析；`docs/research/` 的文件保留為文獻背景，不是必須執行的評估流程。

## 已完成（M1＋M2＋Next.js 遷移 PoC）

- [x] 專案文件重整（`docs/` 分層、AGENTS.md 生成管線）
- [x] 品質閘門：pre-commit ＋ post-commit auto-push（`scripts/git-hooks/`）
- [x] 研究背景文件：文獻回顧、研究設計、BibTeX（29 筆已查證文獻）
- [x] 舊原型（純 HTML/JS）完成並驗證核心、CV、AR 整合，已全部移植後移除
- [x] **遷移工單 01**：pnpm＋Next.js＋TypeScript 工具鏈、Vitest／Testing Library／Playwright、HARD rules 重寫
- [x] **遷移工單 02**：JSON 集中 `src/data/`、純函式集中 `src/lib/`、核心測試移植為 Vitest
- [x] **遷移工單 03**：React 棋盤／回合／面板／存檔／滑鼠鍵盤 fallback
- [x] **遷移工單 04**：pnpm OpenCV.js、鏡頭生命週期、CV 與骰子落點比對、移除 `vendor/`
- [x] **遷移工單 05（舊版）**：pnpm Three.js、AR 對位／光環／算力站／指示／特效與降級（20 格版已移除算力站）
- [x] **遷移工單 06**：Playwright 五情境、文件同步、spec／工單 completed 並歸檔
- [x] **CV 虛擬攝影機**：修正瀏覽器 OpenCV 載入、多標記讀取與影片播放停格；
      新增 `pnpm run demo:cv`，用 3D 棋盤＋假攝影機驗證真辨識與自動移動
- [x] **全 3D 棋盤與相機 AR 改版**（11 張工單）：3D 主視角、骰子翻滾與自動走格、
      小地圖與 2D 降級、全幅相機 AR、HUD／玻璃白面板、撤回、GPU 銀行制、
      玩家 1–4 命名與 `/print` 列印素材頁

> 註：以上為歷史紀錄；現行棋盤為 6×6／20 格、全場 30 GPU 銀行制、每人初始 3 GPU，
> 驗證數字見下。

目前驗證：`pnpm run test` 384 項、`pnpm run e2e` 31 情境（含工具鏈首頁）、typecheck、lint、
`pnpm run build`、`pre-commit run --all-files` 全綠。流程情境皆有明確的流程推進斷言與零 console 錯誤，
失敗時非零退出。真辨識另以 `pnpm run demo:cv` 驗證（見下一節與
[`cv-virtual-camera.md`](cv-virtual-camera.md)）。

## Docker 部署（正式版）

```bash
docker compose up --build -d     # 預設 http://localhost:48080
docker compose logs -f
docker compose down
```

- 對外埠由 `.env` 的 `HOST_PORT` 控制（預設 `48080`），容器內部固定 `3000`；
  改埠不用動 compose 或程式，例如 `HOST_PORT=48081 docker compose up -d`。
- `.env.example` 進版控、真正的 `.env` 不進版控；建置上下文也排除 `.env`。
- 映像是多階段 `node:24-alpine`：建置期跑 `pnpm install --frozen-lockfile` 與 `pnpm build`，
  執行期只帶 standalone 輸出與靜態資源，不含 dev 依賴、測試框架或 Playwright。
- 要對容器跑端到端驗證：`E2E_BASE_URL=http://127.0.0.1:48080 pnpm run e2e`（已實跑 19/19 通過）。
- 本機開發仍用 `pnpm run dev`／`run test`／`run e2e`／`run build`，與容器互不影響。
  本機 dev 與 `pnpm start` 都固定 `3100`，同一時間只能跑一個；同目錄的 dev lock
  由 `pnpm run dev` 自動偵測，重啟用 `pnpm run dev:restart`、停止用 `pnpm run dev:stop`。

## 展示流程（建議）

1. `pnpm install` 後執行 `pnpm run dev`，開啟 `http://localhost:3100`（Playwright 用 `127.0.0.1:3100`）；
   或用上面的 Docker 指令在 48080 展示。
2. 從主畫面「列印素材」進入 `/print`，印出四張玩家代表物展開圖與 30 張 GPU 紙片整版；
   棋盤另印 `src/assets/board-layout.svg`／`.pdf`（50×50 cm）。建議 A4、180–200 g/m² 卡紙，
   列印選「實際大小（100%）」。
3. 鏡頭固定在棋盤正上方；按「開啟相機」授權攝影機，全幅畫面會以四角 ArUco 錨定 AR 內容。
4. 擲骰後 3D 代表物自動逐格前進；開著相機時把實體代表物放上骰子落點，系統連續數幀確認一致後
   承認移動並觸發事件，AR 視圖同步顯示光環、GPU 牌與回合提示。
5. 攝影機／WebGL 不可用時，直接用滑鼠、方向鍵＋Enter 或小地圖選格，遊戲功能不打折。

## 虛擬攝影機驗證（真辨識）

```bash
pnpm run demo:cv     # 需要系統 ffmpeg；約 14 秒
```

流程：擲骰取得點數 → Three.js 用既有 SVG 渲染 3D 棋盤（棋子從起點滑到目標格）
→ 逐格截圖並以 ffmpeg 產 Y4M → Chromium 假攝影機餵入 App → 真 OpenCV 辨識
7 個標記、四角定位、棋子格位 → 遊戲自動移動，結果寫入
`scripts/cv-demo/out/result.json`。截圖在 `docs/development/cv-demo/`，
原理與重跑方式見 [`cv-virtual-camera.md`](cv-virtual-camera.md)。

## 已知限制（如實記錄）

瀏覽器端的真實 ArUco 辨識已由上述虛擬攝影機驗證；**實體印刷棋盤與真實鏡頭已實際玩過，但尚未在各種環境完整驗證**：
我們用紙棋盤、紙棋子與實物攝影機玩過並錄影；不同照明、鏡頭與場地還沒有逐一測試，
反光、對焦、鏡頭畸變與棋子遮擋仍可能影響辨識。
E2E 的「假 CV」情境使用 `?fakeCv=1`，是測試接縫，不是真實辨識。
AR 與 OpenCV 套件均由 pnpm 本機安裝，離線可執行（E2E 有離線操作情境）。

## 工作流約定

- 每張工單走 TDD → code-review（雙代理）→ commit（hooks 全量通過後 auto-push）。
- 詳見 `AGENTS.md` 的 Dev Workflow 章節；spec 與工單已歸檔至 `.scratch/archive/nextjs-migration/`。

## 不在本次範圍

- 前後測問卷、準實驗、學習成效分析。
- 完整 60 題題庫、印刷量產版面（可作為後續延伸）。
