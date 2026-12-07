# Docker 部署（正式版容器）

- Slug: `docker-deploy`
- Status: agreed（共識完成，開發進行中）
- 階段：to-tickets 共識完成，依序實作三張工單

## Problem Statement

目前遊戲只能用本機指令啟動：開發者與展示者得先裝好 Node、pnpm，再執行
`pnpm run dev`／`pnpm run build && pnpm start`。在沒有 Node 環境的展示電腦、
或需要給別人一份「拿到就能跑」的交付物時，門檻太高。所以需要一個 Docker 容器版本，
並讓主機對外的埠號可以單純從環境變數調整，不需要改程式或改 compose 檔。

## Solution

提供一份以 pnpm 套件鎖檔為基礎的多階段 Docker 映像：在建置階段完成
`pnpm build`，在執行階段只帶最少必要的產物（`output: "standalone"` 加上 Next.js
靜態資源），用 `node:24-alpine` 啟動。對外由 Docker Compose 管理，
讀取 `.env` 的 `HOST_PORT`（預設 `48080`）並對應到容器內固定的 `3000`。
版控提供 `.env.example`，本機的 `.env` 不進版控。

既有開發流程完全不變：`pnpm run dev`、`pnpm run test`、`pnpm run e2e`、
`pnpm run build` 仍在本機執行；容器只負責正式版服務。

## User Stories

1. 身為展示者，我拿到專案後只要執行 `docker compose up --build -d`，就能在 `http://localhost:48080` 看到完整遊戲，不必安裝 Node 或 pnpm。
2. 身為展示者，我想改對外埠號時只改 `.env` 的 `HOST_PORT`，不必碰 Dockerfile 或 compose 檔。
3. 身為展示者，我沒有設定 `.env` 時也能直接用，因為預設就是 `48080`。
4. 身為開發者，我希望容器內固定監聽 `3000`，這樣本機 `pnpm run dev` 的 `3000` 不會跟容器打架。
5. 身為開發者，我希望正式版映像越小越好，不要帶進測試框架、Playwright 瀏覽器或開發用的依賴。
6. 身為維護者，我希望 `.env.example` 進版控、`.env` 被忽略，讓每個人都有範本但不會誤提交個人設定。
7. 身為維護者，我希望 `.dockerignore` 排除本機的 `node_modules`、`.next`、測試輸出與 `.env`，避免把不需要的東西送進建置上下文。
8. 身為開發者，我希望容器照樣保有既有的 Next.js 設定（HMR origin 許可、OpenCV.js 的 bundler 別名），不要因為容器化而退化。
9. 身為開發者，我希望 `pnpm-lock.yaml` 是映像安裝的唯一依據，安裝結果可重現。
10. 身為維護者，我希望文件與 README 寫的指令與實際可用指令一致，並更新為「本機開發指令」與「容器啟動指令」兩套。
11. 身為展示者，我希望容器内網站的棋盤、題目、卡片、AR 與存檔功能與本機正式版完全一致。
12. 身為維護者，我希望這個變更照專案流程走：共識 → spec → 工單 → TDD／實作 → 雙代理 code-review → commit 自動推送 → 歸檔。
13. 身為稽核者，我希望 README 如實標記「真實多標記 ArUco 辨識尚未驗證」，不因容器化而被暗示為已完成。

## Implementation Decisions

- **映像策略**：多階段建置。第一階段用 `node:24-alpine` 搭配 pnpm（依 `packageManager` 宣告啟用），取出 `pnpm-lock.yaml` 後安裝依賴並執行正式建置；第二階段只放執行期需要的檔案。
- **Next.js 輸出**：在 Next.js 設定啟用 `standalone` 輸出；building 後把 Next.js 靜態資源補進 standalone 目錄，由它內建的最小伺服器對外服務，而不是在最終映像再跑一次 `pnpm install`。
- **既有設定保留**：`allowedDevOrigins` 與 OpenCV.js 的 `fs` 別名維持原樣，容器化不改動其核心行為。
- **環境變數契約**：唯一對外變數是 `HOST_PORT`，預設值 `48080`；容器內部監聽固定 `3000`。不引入第二個 port 變數，不改動本機 dev 的連接埠。
- **Compose 契約**：提供單一服務的 compose 定義，對應 `${HOST_PORT:-48080}:3000`；服務在容器結束時自動重啟；映像由 compose 現場建置。
- **環境檔契約**：提交一份環境變數範例（`HOST_PORT=48080`），忽略真正的 `.env`；`.dockerignore` 明確排除 `.env`，避免 standalone 輸出把環境檔複製進映像。
- **不變的部分**：遊戲核心、狀態機、資料 JSON、Testing Library／Vitest／Playwright 測試、品質閘門與 post-commit 自動推送全部維持現狀。
- **文件同步**：README 與開發紀錄補上容器啟動章節，並明確區分本機四個常用指令與 Docker 指令；保留「真實多標記辨識尚未驗證」的如實註記。
- **SLUG 與追蹤**：新工作獨立放在新的 `docker-deploy` 工作區，不混進已歸檔的 `nextjs-migration`。

## Testing Decisions

- 既有閘門照跑：`pnpm run test`（91 項 Vitest）、`pnpm run e2e`（7 情境）、`pnpm typecheck`、`pnpm lint`、`pnpm build`、`pre-commit run --all-files`。
- 容器驗證以「真的能啟動並回應」為驗收：以預設值啟動 compose，確認 `http://127.0.0.1:48080` 可取得首頁；再以自訂 `HOST_PORT` 啟動，確認對應埠也可取得首頁；最後確認容器結束時沒有殘留監聽。
- 不新增容器內測試框架、不在映像安裝 Playwright；E2E 仍在本機對容器埠執行（僅驗證連得起來，不改既有 E2E 內容）。

## Out of Scope

- 開發用容器（熱重載）、在容器裡跑 `pnpm run test`／`pnpm run e2e`。
- CI/CD、雲端部署、Kubernetes、反向代理、HTTPS／憑證、網域設定。
- 多實例負載平衡、資料庫、帳號、後端 API。
- 修改遊戲規則、題庫、AR／CV 功能或既有測試。
- 真的多標記 ArUco 辨識驗證（既有已知限制，需實體鏡頭）。
- 把 `.env` 或任何機密放進版控。

## Further Notes

- 官方 Next.js 16 文件指出 standalone 輸出會把建置時的 `.env` 一併複製進執行目錄；因此 `.dockerignore` 排除 `.env` 是必須的，不只是美觀。
- 本專案沒有 `public/` 目錄，因此只需要補 Next.js 的靜態資源目錄，不需要補 `public`。
- 容器內對外服務雖然監聽 `0.0.0.0`，但攝影機權限仍由使用者在瀏覽器點擊後授予；畫面只留在瀏覽器記憶體，容器不接收影像。
