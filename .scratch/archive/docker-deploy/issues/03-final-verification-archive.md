# 03 — 最終驗收、雙代理 review 與歸檔

**What to build:** 把容器化交付收尾成一個可放心交給別人的狀態：跑完既有全部檢查、以容器埠驗證端到端連通、讓 Standards 與 Spec 兩位代理各自 review 並修完發現、提交並自動推送，最後把 spec 與三張工單標為 completed 後歸檔。完成後工作臺乾淨、遠端同步，且待辦清單全部勾選。

**Blocked by:** 02 — 用 .env 換對外埠與文件同步

**Status:** completed

- [x] `pnpm run test`（91 項）、`pnpm run e2e`（7 情境）、typecheck、lint、`pnpm run build`、`pre-commit run --all-files` 全綠
- [x] 容器以預設與自訂埠皆能取得首頁，且停止後沒有殘留監聽
- [x] Standards 與 Spec 雙代理 review 完成，發現皆已修復並重跑檢查
- [x] commit 通過品質閘門並 auto-push 成功，`git status` 乾淨
- [x] spec 與三張工單皆為 completed，並歸檔到 archive 目錄
- [x] 待辦清單全部勾選，回報完成情況（含如實限制）

## Code Review 處置（雙代理 Standards + Spec）

| 發現 | 嚴重度 | 處置 |
|---|---|---|
| 分支尚未併回 main | 硬 | 本工單 commit 後合併回 main 並推送，回到主線 |
| spec／工單 03／待辦仍非 completed、歸檔前置未滿足 | 硬 | 全部翻 completed 並勾選後才歸檔 |
| `playwright.config.ts` 在指向容器時仍啟動本機 dev server | 判斷 | `E2E_BASE_URL` 存在時不啟動 `webServer`；本機模式維持原行為 |
| 91 項數字耦合多檔 | 判斷 | 接受：契約值本就該各自可見，文件契約測試會攔住漂移 |

### 驗證

`pnpm run test` 16 檔／91 項、本機 E2E 7/7、容器 E2E（`E2E_BASE_URL=http://127.0.0.1:48080`）7/7、
typecheck、lint、`pnpm run build`、`pre-commit run --all-files` 全綠。
容器實測：`HOST_PORT=48081` → 48081 回 200／48080 關閉；改回預設 → 48080 回 200；
`docker compose down` 後 48080 不再監聽，重新 `up` 後恢復 200。
