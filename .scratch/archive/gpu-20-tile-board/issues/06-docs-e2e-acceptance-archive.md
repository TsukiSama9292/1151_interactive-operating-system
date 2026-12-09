# 06 — 文件同步、E2E 與完整驗收歸檔

- Status: completed
- Feature: `gpu-20-tile-board`
- 對應 User Stories: 8、11、13、14

## 範圍

- 文件同步（全部改寫為 20 格 GPU 版，不保留 7×7／24 格／算力站現行規則敘述）：
  - `README.md`：遊戲簡介、規則摘要、店面人數、資料檔說明、列印與 AR 說明。
  - `docs/gameplay/rules.md`：整份依 spec 改寫（20 格分佈表、GPU 1～3 經濟、題目抽法、事件 3 好 3 壞、監獄／暫停／再擲、破產即結與同分裁決、ArUco 與列印、降級路徑）。
  - `docs/proposal/期末專題企劃書.md`：改寫與舊規則相關段落——實體層 7×7→6×6／20 格、AR 層移除算力站模型、資料層移除算力站、設備與材料（A1→50×50cm 大圖、移除算力站資產卡與大額 GPU 紙鈔、初始 3 GPU）、遊戲內容與規則（買地收租、過路費、充電站、變賣）改為題目／事件／卡牌、勝負同分裁決移除算力站比值、預期效益與限制中相關句子。改後用 `uv run scripts/build_proposal_docx.py` 重建 `期末專題企劃書_由Markdown產生.docx`，不得更動老師範本格式（字型、大小、表格樣式）。
  - `docs/design/mindmap.md`：更新遊戲設計分支（貨幣、地圖 6×6／20 格、格位組成、勝負條件）；若 `mindmap-tree.mmd` 可重建樹圖／SVG／PNG，一併更新，無法重建則以文字同步並註明。
  - `docs/research/`：僅修正直接描述本專案現行規則的舉例句（如文獻回顧中 7×7、24 格、算力站、初始 1,000 GPU），不動論證、引用、DOI 與研究設計。
  - `docs/development/` 歷史紀錄不重寫，必要時加註舊版；`.opencode/prompts/*.md` 若有寫死舊規則，改片段後跑 `bash scripts/build-agents-md.sh` 重組根 AGENTS.md。
- E2E（`e2e/game-flow.spec.ts` 與必要調整）：
  - 2 人局與 4 人局各完整玩到破產結算（含人數選擇、答題、抽卡／事件、優勝畫面斷言與非零退出）。
  - 無攝影機純滑鼠、純鍵盤兩條路徑各完整推進；暫停橫幅、入監情境至少各觸發一次。
  - 假 CV／mock 辨識：落點與骰子一致時觸發、不一致時忽略、手動確認覆蓋。
  - 無 WebGL、`prefers-reduced-motion`、權限被拒降級情境不中斷遊戲。
  - 結束畫面錯題回顧可見（題目、正解、解析）。
- 手動驗收（如實記錄，不可代打勾充數）：
  - 實際輸出 50×50cm 棋盤並摺四顆棋子，在 45～60cm 俯視距離下以真實鏡頭辨識四邊多格；記錄光線與穩定度結果，失敗則回報並修正版面後重測。
  - 2 人與 4 人實玩各一局，記錄局長與破產節奏；若明顯過短／過長，僅調整 `config.json`／`cards.json` 數值並同步文件。
  - 1024×768 截圖與投影 2 公尺可讀性檢查。
- 收尾：全量閘門 `pnpm test`、`pnpm typecheck`、`pnpm lint`、`pnpm e2e`、`pre-commit run --all-files` 與 `bash scripts/check-doc-links.sh` 全綠；本 spec 與六張工單 `Status` 全改 `completed`，`git mv .scratch/gpu-20-tile-board/ .scratch/archive/gpu-20-tile-board/` 歸檔（歸檔本身不納入當次 commit 前的驗證範圍外，如實記錄）。

## 驗收條件

- 企劃書 Markdown＋docx、`docs/gameplay/rules.md`、README、mindmap 與程式一致，無現行規則語境下的 24 格／算力站買賣殘留。
- 2 人與 4 人 E2E 均玩到破產結算；鍵盤全程可操作；三種降級情境可玩完。
- 實體列印與鏡頭辨識已實測並留有紀錄（或誠實標示未測項目與原因）。
- 全量閘門綠燈；feature 已歸檔至 `.scratch/archive/gpu-20-tile-board/`。

## 測試決策

- 文件以 `check-doc-links.sh` 與 `docs-contract.test.ts` 守門；docx 重建後以腳本產出為準，不手改範本格式。
- E2E 必須有明確斷言（優勝者、錯題回顧、暫停／入監可見）且失敗非零退出，不得只印結果 JSON。
- 物理驗收若因設備不可得無法執行，必須在工單完成紀錄中明列「未實測」與待補事項，不得勾選通過。

## 阻塞關係

- 阻塞：01、02、03、04、05。
- 被阻塞：無（最後一張）。

## 修補紀錄（feat 分支 review）

- E2E：4 人局參數化真正以 4 人經 UI 破產；錯題回顧硬斷言正解內容與主題分母；暫停經停機維護格觸發、入監接續驗暫停；假 CV 不一致以確定性種子硬斷言後手動確認覆蓋。
- 文件：README/plan 數字更正 118 項／11 情境並補 docs-contract 守門；prompts 存檔 key 改 v2 不遷移並重組 AGENTS.md；企劃書一般檔名更新新版、舊版封存；未測項目留痕（1024 已檢查、投影/實印/實玩待補）。
