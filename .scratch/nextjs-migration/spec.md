# Next.js 遷移（PoC 重構）

- Slug: `nextjs-migration`
- Status: draft
- 階段：to-spec 共識（待開發者確認後才進入 to-tickets）

## Problem Statement

現有 PoC 已用純靜態 HTML/CSS/JS 完成並驗證，但缺乏框架化的元件邊界、型別安全與現代測試工具鏈，不利後續維護與協作。需重構為 Next.js＋pnpm 的 TypeScript 專案，完整移植遊戲／CV／AR 功能，並保留既有隱私與離線原則。

## Solution

以 Next.js（App Router、TypeScript）為唯一框架，pnpm 管理套件。AR 沿用 Three.js、辨識留在瀏覽器（OpenCV.js）；既有 JSON 改放 `src/data/` 並用 import 讀取；核心狀態機維持純函式。測試全面改為 Vitest＋Testing Library，E2E 改為 Playwright。HARD rules 大幅重寫以反映新工具鏈，但離線、無後端、無個資、無障礙原則不變。

## User Stories

1. 身為開發者，我用 pnpm 安裝後就能在本機跑起完整遊戲，不必手動下載第三方檔案。
2. 身為開發者，我用 Vitest 測核心邏輯與 CV／AR 規格、Testing Library 測 React 元件、Playwright 跑 E2E。
3. 身為玩家，網頁版保有原本棋盤、題目、卡片、GPU 結算、存檔與 AR 疊合的全部功能。
4. 身為玩家，攝影機不可用時仍能純鍵盤或滑鼠玩完。
5. 身為維護者，改平衡只動 JSON、不改程式；核心仍可獨立測試。
6. 身為展示者，系統離線可玩、鏡頭畫面不離開瀏覽器。
7. 身為維護者，commit 時品質閘門自動跑 typecheck、lint 與單元測試。

## Implementation Decisions

- Next.js App Router＋TypeScript；pnpm 為唯一套件管理。
- 目錄：`src/app`／`src/lib`／`src/components`／`src/data`／`src/tests`，E2E 放 `e2e/`。
- 樣式沿用 `tokens.css` 與既有 CSS，不導入 Tailwind／CSS-in-JS。
- 既有 JSON 搬到 `src/data/` 用 import；核心純函式（狀態機、flow、vision、AR 規格）移到 `src/lib/`，不碰 DOM。
- OpenCV.js／Three.js 改為 pnpm 套件並移除 `vendor/`；需驗證 npm 版 ArUco API 與現行一致。
- AR 引擎維持 Three.js；CV 留在瀏覽器，鏡頭畫面不上傳。
- HARD rules 大幅重寫；pre-commit 保留既有 5 項並升級命令、加入 typecheck／lint；post-commit auto-push 不變。
- 舊 `.scratch/archive/cv-ar-board/` 保持不動，新工作獨立在 `.scratch/nextjs-migration/`。

## Testing Decisions

- 既有 49 項 `node --test` 全改成 Vitest（含 opencv.js 載入方式調整）。
- Testing Library 測 React 元件；Playwright 重寫並取代 CDP 腳本，保留五情境（假 CV、手動滑鼠／鍵盤、無 WebGL、減少動態效果、破產結算）與失敗非零退出。
- 驗證 npm 版 OpenCV.js 的 ArUco 偵測與合成夾具映射結果與舊版一致；若 npm 版在 Node 有多標記限制，Vitest 改用golden結果測純邏輯，真實辨識改由 Playwright 瀏覽器端驗證，並如實記錄限制。
- 離線／無 WebGL／無鏡頭降級情境都要有測試；pre-commit 全量綠燈才 commit。

## Out of Scope

- monorepo／turborepo、`apps/api`、uv、pytest、Docker、獨立 vite 建置工具。
- 後端、帳號、資料庫、多人連線、分析追蹤。
- 前後測問卷與學習成效分析（研究文件僅背景）。
- Tailwind／CSS-in-JS 與 AR 引擎替換。
- 完整 60 題題庫量產與印刷版面量產。
