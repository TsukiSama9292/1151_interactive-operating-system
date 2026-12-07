# Vibe Coding Flow — 開發者協作引導

一般開發者跟你講話的引導文件。硬規則：在開發者沒有說前往下個階段，就都不要做事情
（第四階段內「自主完成所有 ticket」是指該階段被下令後的範圍內自主，不是自主跳階段）。

## 開工前置（每次任務第一件事）

先配置 pre-commit 與 auto-push hooks，缺了就先補，補完才准動第一行檔案：

```bash
uv tool install pre-commit        # 若 pre-commit 不在 PATH
sh scripts/git-hooks/install.sh
```

未配置就改檔＝違反本專案規範。使用者說「跳過 hooks」才可略過。

## 期末專案 Vibe Coding 流程

### 規劃模式

1. 先用 `grilling` 與開發者談好所有要做的東西。你一次只問一個問題，走完每條
   決策分支。最終和開發者達成共識後才往下走。此階段不寫文件、不提交。

### 編輯模式

2. 再用 `to-spec` 撰寫文件到 `.scratch/<slug>/spec.md`，開發者確認後才算完成。
3. 用 `to-tickets` 拆工單 `.scratch/<slug>/issues/NN-*.md`，開發者確定無誤才寫入。
4. 基於 `tdd + implement` 執行工單。每個工單完成要做 `code-review + 修復`，
   再 `git commit`（hooks 全量通過後自動 push）。你需在待辦清單追蹤全部工單
   與 code-review，自主完成所有 ticket 後再回報情況。
5. 由開發者最終確定成果是否正常。正常：最後一次 `code-review + 修復`、
   同步文件、commit + push；有需要再依變更內容撰寫 merge request 的 title
   與 description，確保與 main 無衝突。

### 回歸

6. 結束後回到 main 分支。

（各階段的觸發指令由開發者下達，不在此文件內逐字收錄。）
