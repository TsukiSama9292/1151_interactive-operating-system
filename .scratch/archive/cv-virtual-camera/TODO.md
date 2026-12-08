# 待辦 — 3D 虛擬攝影機與真辨識驗證

每完成一項就勾選；全部完成才回報。

## 前置

- [x] hooks 已安裝（`.git/hooks/pre-commit`、`.git/hooks/post-commit`）
- [x] grilling 共識完成
- [x] spec 共識完成（`.scratch/cv-virtual-camera/spec.md`）
- [x] to-tickets：3 張工單已落檔

## 工單 01 — 瀏覽器 OpenCV 載入、多標記讀取與辨識摘要

- [x] 01 TDD／實作：`opencv-loader.ts`＋`ids` 相容讀取＋摘要行
- [x] 01 全量閘門綠燈＋fixture 假攝影機手動驗證
- [x] 01 code-review＋修復（Standards＋Spec）
- [x] 01 commit＋auto-push

## 工單 02 — 3D 虛擬攝影機 demo 與文件

- [x] 02 TDD／實作：Three.js 場景＋Y4M＋Playwright 編排＋`pnpm run demo:cv`
- [x] 02 demo exit 0（`to === dice`、7 個標記）＋截圖
- [x] 02 code-review＋修復（Standards＋Spec）
- [x] 02 commit＋auto-push

## 工單 03 — 最終驗證、雙代理 review 與歸檔

- [x] 03 全量閘門＋demo＋容器 48080 驗收
- [x] 03 code-review＋修復（Standards＋Spec）
- [x] 03 commit＋auto-push
- [x] 03 spec／工單 completed 並歸檔

## 收尾

- [x] 最後一次 code-review＋修復
- [x] 回報完成情況（含如實限制）
