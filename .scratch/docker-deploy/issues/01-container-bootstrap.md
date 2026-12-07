# 01 — 正式版容器用預設 48080 啟動

**What to build:** 從乾淨的專案開始，只要執行一條 compose 啟動指令，就能在主機的 48080 埠玩到與本機正式版完全相同的遊戲；不需要在主機安裝 Node 或 pnpm。這張工單把容器化的整條路徑打通：Next.js 改用可獨立部署的輸出、多階段映像只帶執行期產物、建置上下文排除本機依賴與環境檔、提供 compose 與環境變數範例，並把 individual 的 `.env` 排除在版控外。完成後本機既有的四個 `pnpm run` 指令必須完全不受影響。

**Blocked by:** None — can start immediately

**Status:** completed

- [x] Next.js 正式建置產生可獨立部署的輸出，且既有 bundler／origin 設定未退化
- [x] 多階段映像在建置階段完成正式建置，執行階段只帶必要檔案，基底為 `node:24-alpine`
- [x] 映像不帶 dev 依賴、測試框架或 Playwright
- [x] 建置上下文排除本機依賴、建置快取、測試輸出與真正的環境檔
- [x] compose 將 host `48080` 對應到容器固定 `3000`，服務結束自動重啟
- [x] 提交環境變數範例（預設 48080），並在版控忽略真正的環境檔；本機另建立一份供實際啟動
- [x] `pnpm run dev`／`test`／`e2e`／`build` 與既有全量閘門維持綠燈
- [x] 以預設值啟動容器後，首頁可在 48080 取得，且流程和存檔功能與本機正式版一致（容器上 7 場 E2E 全綠）

## Code Review 處置（雙代理 Standards + Spec）

| 發現 | 嚴重度 | 處置 |
|---|---|---|
| 直接在主線開發，違反「新功能開 `feat/<slug>`」 | 硬 | 建立 `feat/docker-deploy` 分支後再提交 |
| `.dockerignore` 測試用子串比對，`.env.example` 會讓 `.env` 的排除檢查假通過 | 硬 | 改整行 regex，並分別斷言 `.env`、`.env.*`、`!.env.example` |
| spec／工單／待辦仍標 draft／ready-for-agent，與已完成實作不一致 | 硬 | spec 翻為 agreed，工單 01 與待辦項目勾選 |
| 容器只驗證 HTTP 200 與 hydrate，未驗證流程／存檔 parity | 判斷 | Playwright 支援 `E2E_BASE_URL`，對 48080 實跑 7 情境全綠 |
| `48080`／`3000` 分散多處 | 判斷 | 保留：契約值本就該在範例、compose、測試各自可見，避免改一處就通過自我循環的測試 |

### 驗證

`pnpm test` 15 檔／87 項、`pnpm typecheck`、`pnpm lint`、`pre-commit run --all-files` 全綠；
`docker compose up --build -d` 成功，容器映射 `48080→3000`，容器上 E2E 7/7 通過。
