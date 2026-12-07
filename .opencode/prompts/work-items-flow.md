# Work Items Flow — 核心功能需求流程

如果需求不是單純前端小改，而是涉及遊戲核心規則、辨識管線、資料格式、
研究方法或部署方式等較重要的核心功能，就走此流程：基於下方四階段模式達成
共識後，建立 work item 並指派給維護者（TsukiSama9292）處理。

## 本專案 work item 流程（local markdown tracker）

issue tracker 為 `.scratch/<feature>/`，不是 GitHub Issues（離線可工作）。

### 規劃模式

硬規則：在使用者沒有說前往下個階段，就都不能自主前往下個階段。每個階段
結束後停下來等指令。

1. 先用 `grilling` 達成開發共識。你一次只問一個問題，走完每條決策分支，
   釐清問題邊界與修改範圍。此階段不撰寫任何文件，不提交任何東西。
2. 再用 `to-spec` 達成 spec 共識（寫入 `.scratch/<slug>/spec.md` 前先經確認）。
3. 用 `to-tickets` 達成 ticket 共識（拆分、範圍與阻塞關係確認後才寫入
   `.scratch/<slug>/issues/NN-*.md`）。
4. 建立單一 work item（一張），描述包含原始需求、Spec 共識、Ticket 共識，
   `@maintainer` 指派。

### 執行模式（維護者接手後）

- 依 dev-workflow 的 4→5→6 階段執行：TDD 實作 → code-review → commit
  （hooks 全量通過後 auto-push）→ 全部完成後歸檔到 `.scratch/archive/`。

（各階段的觸發指令由使用者下達，不在此文件內逐字收錄。）
