# 06 — 整合驗收與文件同步

- Status: completed
- Feature: `cv-ar-board`
- 對應 User Stories: 5、8

## 範圍

- 全流程整合驗收：擲骰 → 實體棋子移動 → CV 觸發 → AR 渲染 → 答題／結算 → 換手，瀏覽器零 console 錯誤。
- 三種降級情境驗證：無攝影機、無 WebGL、減少動態效果；每種都能完整玩完一局。
- 同步文件：開發計畫標記 PoC 完成項目、遊戲規則補上 ArUco 棋子與手動確認流程。
- 收尾：spec 與全部工單 Status 改為 `completed`，Feature 目錄由 `.scratch/cv-ar-board/` 移到 `.scratch/archive/cv-ar-board/`。

## 驗收條件

- `pre-commit run --all-files` 全數通過，commit 後 auto-push 成功。
- 核心測試全綠；歸檔後 `.scratch/archive/cv-ar-board/` 含 spec 與六張工單。
- 文件相對連結檢查通過。

## 測試決策

- 以無頭瀏覽器與合成夾具做整合驗收；手動降級情境逐項勾檢。
- 本張完成才會把 spec 翻為 completed 並歸檔。

## E2E 執行紀錄（2026-12-07）

- `prototype/tests/e2e-smoke.mjs` 已加入明確斷言，失敗時非零退出（不再只是印 JSON）。五情境全數零 console 錯誤：
  - 假 CV 全流程：`nextPlayer=true`、`saved=true`、`fxLabel="! 答錯"`、`arFailure=false`。
  - 手動滑鼠／鍵盤：`mouseQuiz=true`、`keyboardModal=quiz-modal`、`tileFocusable=0`。
  - 無 WebGL（個別模擬）：`webglDisabled=true`、`stillPlayable=true`、`nextPlayer=true`。
  - 減少動態效果（個別模擬）：`reducedMotion=true`、`stillPlayable=true`、`nextPlayer=true`。
  - 破產結算：`gameOver=true`、`winner=true`；此測試抓到並修復 `openOver()` 對字串呼叫 `join` 的 bug。
- 核心＋CV＋AR 共 49 項 `node --test` 全綠；pre-commit 5 項全過。
- 文件同步：PoC 定位（不做前後測）已寫入開發計畫／遊戲規則／README；研究文件加「僅背景參考」註記。

## 阻塞關係

- 阻塞：03、04、05。
- 被阻塞：無（最後一張）。
