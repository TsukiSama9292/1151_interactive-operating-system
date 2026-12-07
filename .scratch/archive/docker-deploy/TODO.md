# 待辦清單 — docker-deploy

> 追蹤 3 張工單的 TDD／實作、雙代理 code-review＋修復、commit＋auto-push。
> 每完成一項就勾選；全部完成才回報。

## 前置

- [x] Grilling 共識完成（正式版／host 48080→容器 3000／compose／.env.example／小映像／Node 24 Alpine）
- [x] to-spec：spec.md 已落檔（draft）
- [x] to-tickets：3 張工單已落檔

## 工單 01 — 正式版容器用預設 48080 啟動

- [x] 01 TDD／實作：standalone 輸出＋多階段映像＋dockerignore＋compose＋環境檔
- [x] 01 全量閘門綠燈＋容器預設埠可達（容器上 E2E 7/7）
- [x] 01 code-review＋修復（Standards＋Spec；見 issue 處置表）
- [x] 01 commit＋auto-push（961d190，feat/docker-deploy）

## 工單 02 — 用 .env 換對外埠與文件同步

- [x] 02 TDD／實作：HOST_PORT 換埠＋README／開發紀錄同步
- [x] 02 全量閘門綠燈＋自訂埠可達（48081/48080 實測）
- [x] 02 code-review＋修復（Standards＋Spec；見 issue 處置表）
- [x] 02 commit＋auto-push（86a653d）

## 工單 03 — 最終驗收、雙代理 review 與歸檔

- [x] 03 全量閘門＋容器連通性驗收（本機 E2E 7/7、容器 E2E 7/7）
- [x] 03 code-review＋修復（Standards＋Spec；見 issue 處置表）
- [x] 03 commit＋auto-push（a03bcc4；合併 main 9d09d11）
- [x] 03 spec／工單 completed 並歸檔

## 收尾

- [x] 最後一次 code-review＋修復（雙代理；見 issue 03 處置表）
- [x] 回報完成情況（待辦全部勾選，已向開發者回報）
