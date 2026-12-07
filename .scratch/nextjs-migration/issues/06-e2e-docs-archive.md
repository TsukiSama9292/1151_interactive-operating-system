# 06 — E2E、文件同步與歸檔

- Status: open
- Feature: `nextjs-migration`
- 對應 User Stories: 1、2、6、7

## 範圍

- 以 Playwright 重寫並取代舊 CDP 腳本，保留五情境：假 CV 全流程、手動滑鼠／鍵盤、無 WebGL、減少動態效果、破產結算；失敗時非零退出。
- 移除舊 `prototype/`（確認功能已全部搬移後）。
- 更新 README 與 `docs/development/`、`docs/gameplay/` 的路徑、指令與工具鏈說明；研究文件維持「僅背景」註記。
- spec 與全部工單 `Status: completed`，歸檔到 `.scratch/archive/nextjs-migration/`。

## 驗收條件

- `pnpm test`、`pnpm e2e`、typecheck、lint、`pre-commit run --all-files` 全綠；commit 後 auto-push 成功。
- 文件連結檢查通過；README 指令與實際套件腳本一致。
- 歸檔後含 spec 與六張工單；舊 `prototype/` 已移除。

## 測試決策

- E2E 斷言不可只檢查元素存在，需包含流程推進與零 console 錯誤。
- 本張完成才會把 spec 翻為 completed 並歸檔。

## 阻塞關係

- 阻塞：03、04、05。
- 被阻塞：無（最後一張）。
