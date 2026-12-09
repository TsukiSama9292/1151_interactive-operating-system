# 待辦清單 — gpu-20-tile-board

> 追蹤 6 張工單的 TDD／實作、雙代理 code-review＋修復、commit＋auto-push。
> 每完成一項就勾選；全部完成才回報。

## 前置

- [x] Grilling 共識定稿（20 格 GPU 版、紙張插畫＋AI 主題、原創迷因、保留簡化 AR）
- [x] Spec 已建立（`spec.md`，Status: completed）
- [x] 品質閘門已配置（pre-commit、post-commit 均已安裝驗證）
- [x] 工單拆分確認（本目錄 `issues/01`～`06`）

## 工單 01 — 資料契約與內容（20 格、30 題、16 卡）

- [x] 01 TDD：資料契約測試（數量、矩陣、值域、舊欄位移除）
- [x] 01 實作：board／config／questions／cards 四檔改寫
- [x] 01 全量閘門相關項綠燈
- [x] 01 code-review（Standards＋Spec 雙代理）＋修復
- [x] 01 commit＋auto-push

## 工單 02 — 核心狀態機與存檔 v2

- [x] 02 TDD：轉移、破產三路徑、同分裁決、抽題／牌堆、存檔 schema
- [x] 02 實作：core／types／flow／storage 改寫，移除算力站與提示
- [x] 02 全量閘門相關項綠燈
- [x] 02 code-review（Standards＋Spec 雙代理）＋修復
- [x] 02 commit＋auto-push

## 工單 03 — 棋盤 UI 與紙張插畫視覺

- [x] 03 TDD：ringCell 20 格對照、元件可見文字（人數、難度、暫停、錯題回顧）
- [x] 03 實作：Board 6×6、AI 晶片島、角色資產、面板改寫、移除 StationPanel
- [x] 03 全量閘門相關項綠燈
- [x] 03 code-review（Standards＋Spec 雙代理）＋修復
- [x] 03 commit＋auto-push

## 工單 04 — 可列印棋盤與摺紙棋子

- [x] 04 TDD：版面結構測試（20 格、ID 齊全、幾何自洽）
- [x] 04 實作：board-layout.svg／pdf、piece-10～13、vision 幾何、合成夾具
- [x] 04 摺一顆棋子實測
- [x] 04 code-review（Standards＋Spec 雙代理）＋修復
- [x] 04 commit＋auto-push

## 工單 05 — AR 6×6 整合與簡化疊合

- [x] 05 TDD：格位映射、骰子一致性、簡化 AR 內容、降級測試
- [x] 05 實作：vision 映射、ar-content／render／scene 簡化、cv-demo 同步
- [x] 05 全量閘門相關項綠燈
- [x] 05 code-review（Standards＋Spec 雙代理）＋修復
- [x] 05 commit＋auto-push

## 工單 06 — 文件同步、E2E 與完整驗收歸檔

- [x] 06 TDD：E2E 2 人／4 人全程、鍵盤路徑、降級情境、錯題回顧斷言
- [x] 06 實作：README、rules、企劃書＋docx、mindmap、research 舉例句同步
- [ ] 06 手動驗收：50cm 印出＋摺棋子＋鏡頭實測＋實玩節奏（未測，見工單 06 完成紀錄，待補）
- [x] 06 全量閘門綠燈（test／typecheck／lint／e2e／pre-commit／doc-links）
- [x] 06 code-review（Standards＋Spec 雙代理）＋修復
- [ ] 06 commit＋auto-push＋歸檔（本提交完成）

## 收尾

- [x] 最後一次 code-review＋修復（工單 06 雙代理已執行並修復）
- [x] 回報完成情況（包含未實測項目，如實說明，見本次回報與工單 06 完成紀錄）

## 備註

- 工作樹在拆工單當下有一筆 `next-env.d.ts` 未提交變更（dev server 自動產出），實作前須先確認處置，不得混入無關 commit。
- 簡體／繁體用字在簡報階段再統一校對，不阻礙工單拆分。
