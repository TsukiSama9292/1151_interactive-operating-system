# 03 — 最終驗收、雙代理 review 與歸檔

**What to build:** 把容器化交付收尾成一個可放心交給別人的狀態：跑完既有全部檢查、以容器埠驗證端到端連通、讓 Standards 與 Spec 兩位代理各自 review 並修完發現、提交並自動推送，最後把 spec 與三張工單標為 completed 後歸檔。完成後工作臺乾淨、遠端同步，且待辦清單全部勾選。

**Blocked by:** 02 — 用 .env 換對外埠與文件同步

**Status:** ready-for-agent

- [ ] `pnpm run test`（91 項）、`pnpm run e2e`（7 情境）、typecheck、lint、`pnpm run build`、`pre-commit run --all-files` 全綠
- [ ] 容器以預設與自訂埠皆能取得首頁，且停止後沒有殘留監聽
- [ ] Standards 與 Spec 雙代理 review 完成，發現皆已修復並重跑檢查
- [ ] commit 通過品質閘門並 auto-push 成功，`git status` 乾淨
- [ ] spec 與三張工單皆為 completed，並歸檔到 archive 目錄
- [ ] 待辦清單全部勾選，回報完成情況（含如實限制）
