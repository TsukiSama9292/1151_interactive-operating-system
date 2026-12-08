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
- [x] **遷移工單 05**：pnpm Three.js、AR 對位／光環／算力站／指示／特效與降級
- [x] **遷移工單 06**：Playwright 五情境、文件同步、spec／工單 completed 並歸檔

目前驗證：`pnpm run test` 101 項、`pnpm run e2e` 7 情境（含工具鏈首頁）、typecheck、lint、
`pnpm run build`、`pre-commit run --all-files` 全綠。流程情境皆有明確的流程推進斷言與零 console 錯誤，
失敗時非零退出。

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
- 要對容器跑端到端驗證：`E2E_BASE_URL=http://127.0.0.1:48080 pnpm run e2e`（已實跑 7/7 通過）。
- 本機開發仍用 `pnpm run dev`／`run test`／`run e2e`／`run build`，與容器互不影響。

## 展示流程（建議）

1. `pnpm install` 後執行 `pnpm run dev`，開啟 `http://localhost:3000`（Playwright 用 `127.0.0.1:3000`）；
   或用上面的 Docker 指令在 48080 展示。
2. 印出 `src/assets/board-layout.svg` 與四張 `src/assets/piece-*.svg` 貼紙（A3／A2，霧面護貝）。
3. 鏡頭固定在棋盤正上方；按「啟動辨識」授權攝影機。
4. 擲骰後玩家在實體棋盤移動棋子；系統連續數幀確認換格後觸發事件並在畫面即時渲染 AR。
5. 攝影機／WebGL 不可用時，直接用滑鼠或方向鍵＋Enter 選格，遊戲功能不打折。

## 已知限制（如實記錄）

npm 版 `@techstark/opencv-js@5.0.0-release.1` 在 Node 對多標記影像只回傳 1 筆；
Vitest 以 `src/data/fixture-detection.json` 的宣告參考值驗證純映射／穩定化邏輯。
E2E 的「假 CV」情境使用 `?fakeCv=1`，**真實多標記 ArUco 辨識尚未驗證**，需日後以實體鏡頭確認。
AR 與 OpenCV 套件均由 pnpm 本機安裝，離線可執行（E2E 有離線操作情境）。

## 工作流約定

- 每張工單走 TDD → code-review（雙代理）→ commit（hooks 全量通過後 auto-push）。
- 詳見 `AGENTS.md` 的 Dev Workflow 章節；spec 與工單已歸檔至 `.scratch/archive/nextjs-migration/`。

## 不在本次範圍

- 前後測問卷、準實驗、學習成效分析。
- 完整 60 題題庫、印刷量產版面（可作為後續延伸）。
