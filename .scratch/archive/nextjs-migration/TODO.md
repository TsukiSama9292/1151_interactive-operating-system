# 待辦清單 — nextjs-migration

> 追蹤 6 張工單的 TDD／實作、雙代理 code-review＋修復、commit＋auto-push。
> 每完成一項就勾選；全部完成才回報。

## 前置

- [x] Grilling 共識完成（重構 PoC、Next.js＋pnpm、Three.js、無 api/monorepo/uv/Docker）
- [x] to-spec：spec.md 已落檔（draft）
- [x] to-tickets：6 張工單已落檔

## 工單 01 — 工具鏈與硬規則

- [x] 01 TDD／建立 pnpm＋Next.js＋TS＋測試工具鏈（Vitest／Testing Library／Playwright）
- [x] 01 重寫 .opencode/prompts／重建 AGENTS.md／升級 pre-commit
- [x] 01 全量閘門綠燈（pnpm test 5/5、typecheck、lint、build）
- [x] 01 code-review（Standards＋Spec）＋修復（fresh clone 空目錄、token、README、uv 註記）
- [x] 01 commit＋auto-push

## 工單 02 — 資料與核心邏輯

- [x] 02 TDD：Vitest 版核心測試先紅
- [x] 02 實作：JSON 到 src/data、純函式到 src/lib、49 項測試移植
- [x] 02 全量閘門綠燈（60 項／10 檔、typecheck、lint）
- [x] 02 code-review＋修復（Standards＋Spec 雙代理；見 issue 處置表）
- [x] 02 commit＋auto-push（0c9fff1）

## 工單 03 — 棋盤 UI

- [x] 03 TDD：Testing Library 元件測試
- [x] 03 實作：棋盤／回合／面板／存檔／滑鼠鍵盤 fallback
- [x] 03 全量閘門綠燈（69 項、typecheck、lint、build）
- [x] 03 code-review＋修復（Standards＋Spec 雙代理；見 issue 處置表）
- [x] 03 commit＋auto-push（2a5c7ae）

## 工單 04 — CV 管線

- [x] 04 TDD：Vitest 合成夾具＋鏡頭生命週期測試
- [x] 04 實作：pnpm OpenCV.js、vision 移植、鏡頭生命週期、移除 vendor/
- [x] 04 全量閘門綠燈（76 項、typecheck、lint、build）
- [x] 04 code-review＋修復（Standards＋Spec 雙代理；見 issue 處置表）
- [x] 04 commit＋auto-push（42ba7d9）

## 工單 05 — AR 渲染與內容

- [x] 05 TDD：對位與規格測試
- [x] 05 實作：pnpm Three.js、光環／算力站／指示／特效／降級
- [x] 05 全量閘門綠燈（81 項、typecheck、lint、build）
- [x] 05 code-review＋修復（Standards＋Spec 雙代理；見 issue 處置表）
- [x] 05 commit＋auto-push（71cbea3）

## 工單 06 — E2E／文件／歸檔

- [x] 06 TDD：Playwright 六情境（五情境＋首頁工具鏈）
- [x] 06 實作：移除 prototype、文件同步、spec／工單 completed 並歸檔
- [x] 06 全量閘門綠燈（test 82、e2e 6、typecheck、lint、build、doc-links）
- [x] 06 code-review＋修復（見 issue 處置表）
- [x] 06 commit＋auto-push（76a3006）

## 收尾

- [x] 最後一次 code-review＋修復（雙代理；見 issue 06 處置表）
- [x] 回報完成情況（待辦全部勾選，已向開發者回報）
