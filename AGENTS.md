<!-- GENERATED — do not edit directly. -->
<!-- Source: .opencode/prompts/AGENTS.md plus every other -->
<!-- .opencode/prompts/*.md (alphabetical). Rebuild with -->
<!-- `bash scripts/build-agents-md.sh`; the pre-commit hook -->
<!-- rebuilds and stages AGENTS.md automatically. -->


# AGENTS.md — 大富翁 AI 通識教育 期末專案 AI Instructions

> Source header for the generated root `AGENTS.md`. Do not edit the root
> directly — edit files in `.opencode/prompts/` and run
> `bash scripts/build-agents-md.sh` (the pre-commit hook does this and
> stages the result automatically).

## Quick Reference

- **Language**: Traditional Chinese for all user-facing and academic content
- **Project**: 「大富翁 AI 通識教育」— AR ＋實體桌遊的 AI 通識教材（期末專題）
- **Stack**: static web prototype（HTML/CSS/JS + Three.js + OpenCV.js），無後端
- **Repo**: GitHub `TsukiSama9292/1151_interactive-operating-system`
- **Always verify**: `git status --short` before editing

### 目錄結構

```
docs/proposal/    企劃書 docx（archive/ 存放舊版本）
docs/design/      心智圖、系統架構圖（.mmd/.png/.svg/.html 源檔）
docs/gameplay/    遊戲規則、題庫設計、卡片設計
docs/research/    文獻回顧、研究設計、BibTeX（研究價值基礎）
docs/development/ 開發計畫與紀錄
prototype/        可玩的網頁原型（純靜態，可直接開啟）
scripts/          build-agents-md.sh、檢查腳本、git hooks
.agents/skills/   agent 技能（grilling / to-spec / to-tickets / tdd / code-review …）
.opencode/prompts/ AGENTS.md 各組成片段（本目錄）
```

### 常用指令

```bash
bash scripts/build-agents-md.sh      # 重建根 AGENTS.md（冪等）
bash scripts/git-hooks/install.sh    # 每個 clone 裝一次 hooks
pre-commit run --all-files           # 全量閘門
python3 -m http.server 8000 -d prototype   # 本地試玩原型
```

### 研究與文獻

- Zotero MCP（`http://127.0.0.1:23120/mcp`）可用：查館藏、全文、語意搜尋、匯出 BibTeX
  （`export_bibliography`）。連不上代表 Zotero 沒開，先提醒使用者啟動。
- 引用一律先查證再寫入 `docs/research/references.bib`；不確定的書目不要寫。

### Hard rule：先配置好品質閘門，才能開始行動

任何修改檔案／提交的任務開始前，AI 必須先確認（缺了就先補上，再動手）：

1. `.pre-commit-config.yaml` 存在且可執行；
2. `pre-commit install` 已跑過（`.git/hooks/pre-commit` 存在）；
3. `.git/hooks/post-commit` 已由 `sh scripts/git-hooks/install.sh` 安裝。

未完成以上配置就直接改檔＝違反本專案規範。


---

<!-- source: .opencode/prompts/accessibility.md -->

# Accessibility — 無障礙與互動規範

## Standards

- Target WCAG 2.2 AA（作為 AI 通識教材，無障礙是 SDG 10 的實質承諾）。
- Semantic HTML first; add ARIA only when native semantics are insufficient.

## 遊戲操作

- 主要流程（擲骰、答題、買地、抽卡）必須可純鍵盤操作；
  棋盤格位以方向鍵巡覽、Enter 選擇（攝影機不可用時的主要替代路徑）。
- 觸控目標至少 44px；icon-only 按鈕要有 `aria-label` 與可見 focus ring。
- 不移除 focus ring；焦點順序＝回合流程順序。

## 答題與回饋

- 題目區 `role="status"` `aria-live="polite"`，答案公布後螢幕閱讀器會朗讀。
- 答對／答錯不只用顏色：加圖示＋文字（「答對 +200 GPU」）。
- 錯誤訊息綁在欄位旁（`aria-describedby`），失焦後才校驗，不逐字跳警告。

## Motion

- 粒子、翻卡、AR 動畫尊重 `prefers-reduced-motion: reduce`：
  改為直接切換狀態，不做位移縮放。
- 動畫不阻塞操作；任何動畫都有跳過按鈕或點擊即完結。

## 無攝影機／無 WebGL 的降級

- WebGL 不可用：切純 2D 棋盤視圖，遊戲完整可玩。
- 攝影機不可用：滑鼠／鍵盤手動選格（見 authentication.md）。
- 降級路徑不是殘缺版：勝負、題庫、卡牌全部功能齊備。


---

<!-- source: .opencode/prompts/api-design.md -->

# Data Contract — 資料契約（HARD rules）

本專案無後端。所有持久化資料都是 `prototype/data/` 下的 JSON 檔
＋瀏覽器 `localStorage`。這些是 HARD rules；被規則擋住時停下來問，不要破壞。

## JSON 資料檔（唯一資料來源）

| 檔案 | 內容 |
|---|---|
| `prototype/data/questions.json` | 分級題庫：id、text、answer、level(1-3)、topic、explanation、sdg |
| `prototype/data/cards.json` | 機會／命運卡：id、title、meme、effect、knowledge |
| `prototype/data/board.json` | 棋盤 24 格：index、type(start/blank/ai_station/chance/fate/charging)、price/toll/question |
| `prototype/data/config.json` | 遊戲常數：initialGPU、passStart、rentRange、rewardRange … |

規則：

- **程式碼不得硬編遊戲數值**（GPU、價格、題目獎勵、格位配置）。
  一律從上述 JSON 讀；改平衡＝改 JSON，不改 JS。
- 每筆資料要有穩定的 `id`（字串），程式以 id 引用，不用陣列索引。
- `answer` 比對採「去除首尾空白＋全形半形正規化＋不區分大小寫」，
  多重正確答案放 `answers: []` 陣列。
- 題目必須帶 `level` 與 `topic`，缺一不可（分級獎勵與學習診斷依賴它們）。
- 新增題目／卡片時同步檢查 `docs/gameplay/` 的規則文件是否需要更新。

## localStorage 玩家狀態

- 唯一 key：`monopoly-ai-save-v1`（版本化；未來結構變更開 `v2` 並提供迁移）。
- 結構：`{ players[], turnIndex, phase, deckState, rngSeed, savedAt }`。
- **不存任何個人資訊**（姓名以外的資料一律不存；無帳號系統、無伺服器）。
- 讀取時做 schema 檢查：版本不符或欄位缺失 → 丟棄存檔回到初始狀態，
  不要嘗試修復半損的狀態。
- 設計原則：頁面重新整理後遊戲可繼續（企劃書第四節的狀態機要求）。

## 擴充介面

- 未來若加多人連線／後端，JSON 讀取層必須集中在單一模組
  （`prototype/js/data.js`），屆時只換該模組的實作，不動遊戲核心。


---

<!-- source: .opencode/prompts/authentication.md -->

# State & Permission — 狀態、權限與隱私邊界

本專案無帳號、無後端、無登入。這裡的「permission」指**攝影機權限**與
**資料邊界**，都是 HARD rules。

## 攝影機（getUserMedia）權限

- 只在使用者**主動點擊「啟動辨識」按鈕**時才呼叫 `getUserMedia`，
  不在頁面載入時自動索取權限。
- 權限被拒／裝置不存在時：顯示可理解的中文錯誤與補救指引
  （「請允許攝影機，或改用滑鼠點選格位」），遊戲不得因此中斷——
  手動選格是永遠可用的 fallback。
- 關閉辨識或離開頁面時，呼叫所有 track 的 `stop()` 釋放攝影機，
  瀏覽器列的錄製指示燈必須熄滅。
- 攝影機畫面**只留在瀏覽器記憶體**：不截圖、不上傳、不寫 localStorage。

## 資料邊界（隱私）

- 不收集任何玩家個資；無帳號、無 Cookie、無分析追蹤。
- localStorage 只存遊戲狀態（見 `api-design.md`），可隨時由使用者在
  開發者工具清除；提供「清除存檔」按鈕。
- 第三方資源（Three.js／OpenCV.js／字型）必須可本機載入，
  遊戲進行中不需連網（企劃書第四節離線要求）。

## 無障礙權限情境

- 攝影機不可用者必須能完整玩完遊戲（滑鼠點選格位、鍵盤操作骰子與答題）。
- `prefers-reduced-motion` 時停用 AR 動畫，只保留狀態更新。


---

<!-- source: .opencode/prompts/commands-and-operations.md -->

# Commands & Operations — 操作流程與指令

Use the narrowest command set that matches the touched surface.

## 品質閘門（每個 clone 裝一次）

```bash
uv tool install pre-commit
sh scripts/git-hooks/install.sh
pre-commit run --all-files
```

## 文件

```bash
bash scripts/build-agents-md.sh          # 重建根 AGENTS.md
bash scripts/check-doc-links.sh          # 相對連結檢查
bash scripts/check-tracked-secrets.sh    # 機密掃描
```

## 原型（prototype/，純靜態）

```bash
python3 -m http.server 8000 -d prototype # 本地試玩（攝影機需 localhost/HTTPS）
```

- 無 build 步驟；改完重新整理瀏覽器即可。
- WebCam 辨識功能需要 `localhost` 或 HTTPS，直接 `file://` 開啟會被擋。

## 心智圖與架構圖

```bash
mmdc -i docs/design/mindmap-tree.mmd -o docs/design/mindmap-tree.png \
     -s 2 -b white            # 重輸心智圖（需 @mermaid-js/mermaid-cli）
mmdc -i docs/design/mindmap-tree.mmd -o docs/design/mindmap-tree.svg -b white
```

- `architecture.html` 用瀏覽器開啟後截圖／列印輸出為 `architecture.png`。

## 企劃書 docx

- 內容來源是 `docs/proposal/期末專題企劃書.docx`；用 Word/LibreOffice 編輯，
  **不動範本格式（字型、大小、表格樣式）**。
- 舊版本放 `docs/proposal/archive/`，不要覆蓋主檔。

## Verification Before Final Response

- `git status --short` ＋ 檢查相關 diff。
- 改 `.opencode/prompts/` → `bash scripts/build-agents-md.sh`。
- 改 `prototype/` → 開靜態伺服器確認無 console 錯誤。
- 改 `docs/` → `bash scripts/check-doc-links.sh`。
- 全部結束 → `pre-commit run --all-files`。


---

<!-- source: .opencode/prompts/components.md -->

# Components — 原型元件所有權與共用規則

`prototype/` 是無 build 的原生 ES module 專案；每個元件＝一個 `.js` 模組
＋對應的繪製／DOM 更新函式。沒有框架，不引入 UI 函式庫。

## 模組劃分

| 模組 | 職責 |
|---|---|
| `js/main.js` | 啟動、事件接線、render 迴圈 |
| `js/core.js` | 狀態機與結算（純函式，見 database-design.md） |
| `js/data.js` | 讀取 `data/*.json` 的唯一入口 |
| `js/board.js` | 棋盤繪製、格位高亮、手動點選格位 |
| `js/dice.js` | 擲骰 UI 與動畫 |
| `js/quiz.js` | 填空題面板、答案比對、解析顯示 |
| `js/cards.js` | 機會／命運卡翻牌與效果套用 UI |
| `js/ar.js` | WebCam + OpenCV.js 辨識 + Three.js 疊合（可關閉） |
| `js/storage.js` | localStorage 存檔／讀檔／清除 |

## Extraction Rules

- 同樣的 UI 模式出現兩次才抽共用函式；不預先抽象。
- 跨模組只透過 `core.js` 的狀態與 `data.js` 的資料互動；
  `ar.js` 不得直接改遊戲狀態——辨識結果送事件給 `main.js`。
- 新增模組前先檢查既有模組是否已涵蓋；功能重疊是 code-review 的退回理由。

## 渲染規則

- 狀態變更 → `render(state)` 重畫；不做手動 DOM patch 散落各處。
- 動畫（骰子、翻卡、AR 疊合）不阻塞狀態機：動畫結束發事件，
  狀轉移本身由 core 決定。


---

<!-- source: .opencode/prompts/database-design.md -->

# Game Core Design — 遊戲核心狀態機（HARD rules）

對應企劃書第四節（三）遊戲核心層。核心邏輯集中在
`prototype/js/core.js`（純函式、可測試），不碰 DOM、不碰攝影機。

## 狀態機（唯一合法的流程）

```
WAIT_ROLL → MOVING → TRIGGER_TILE → SETTLE → next player → WAIT_ROLL
                └─(破產)→ GAME_OVER
```

- `phase` 只能依上圖轉移；非法轉移（例如結算中擲骰）直接丟例外。
- 每次轉移後立刻存檔（`localStorage`），保證重新整理可續玩。
- 「暫停一回合」「前進 N 格」等卡效果在 `SETTLE` 後排入 `pendingEffects`，
  由下一回合開始前消化，不得在效果中途中斷狀態機。

## GPU 結算（數值來自 config.json，不硬編）

- 初始 1,000；過起點 +200；填空題對 +100/+200/+300（level 1/2/3）、錯 -50。
- 算力站購買 200～400；過路費 50～150；擁有者答對當題過路費加倍、答錯減半。
- 現金不足 → 半價變賣算力站；仍不足 → 破產 → 立即結算。
- 破產結算：最高 GPU 勝；同分比算力站總值 → 比答對題數 → 仍同分並列。

## 題目判定

- 同一局同題不重複（用 `rngSeed` 決定抽題順序，可重現、可測試）。
- 答錯顯示一句 `explanation`，記錄到 `player.stats`（答對數、錯題清單、
  各 topic 表現）——期末報告的學習診斷數據來自這裡。

## 測試邊界

- `prototype/tests/core.test.mjs` 用 node 直接跑（`node --test`），
  覆蓋：狀態機合法轉移、破產結算、同分裁決、題目不重複、卡效果排程。
- core.js 不得 import DOM／WebGL／camera 相關模組；違反即測試失敗。


---

<!-- source: .opencode/prompts/dev-workflow.md -->

# Dev Workflow — 期末專案開發管線

New work flows through six stages, each a skill. A stage starts only when the
previous one is explicitly agreed — do not skip ahead or combine.

**Prerequisite（硬規則）**：先配置好 hooks（`sh scripts/git-hooks/install.sh`），
確認 `.git/hooks/pre-commit` 與 `.git/hooks/post-commit` 都在，才准進入第一階段。
Issue tracker 為 local markdown：`.scratch/<feature>/`。

1. **grilling** — Clarify the problem. One question at a time, walk each branch
   of the decision tree, resolve dependencies. Look facts up in the environment
   rather than asking; the user owns the DECISIONS. Stop when AI + user share a
   mental model.
2. **to-spec** — No further interview. Distill into `.scratch/<feature-slug>/spec.md`.
   Spec = conceptual consensus, NOT code: Problem Statement, Solution, numbered
   User Stories, Implementation Decisions, Testing Decisions, Out of Scope.
   No file paths or code snippets.
3. **to-tickets** — Split spec into vertical-slice tickets, ONE file each:
   `.scratch/<feature-slug>/issues/<NN>-<slug>.md` (numbered from 01).
   Present, iterate until approved, then write.
4. **implement & tdd** — TDD is the default for game logic (GPU 結算、回合狀態機、
   題目判定)；UI 與視覺可先做後補測試。Each ticket: tests first → minimal
   implementation → full suite green → **code-review before commit** → commit
   （hooks 自動重組 AGENTS.md 並在全量通過後 auto-push）。
5. **code-review** — TWO parallel subagents per ticket:
   - Standards agent: repo conventions（繁中、無 build 依賴、數值集中 data/）+
     functional overlap with existing code.
   - Spec agent: does the work fulfill its `issues/NN-*.md`?
   Fix findings, re-run, then commit. Final ticket also syncs docs.
6. **archive** — spec AND every issue file `Status: completed` → flip spec to
   `completed`, then `git mv .scratch/<feature-slug>/ .scratch/archive/<feature-slug>/`.

Pipeline is a loop: stage-5 findings can bounce back to grilling/spec/tickets.


---

<!-- source: .opencode/prompts/git-hooks.md -->

# Git Hooks — commit → gate → push 流程

每次 `git commit` 都會跑 gate，`git push` 由 post-commit hook 在全量
通過後自動做。不要用 `--no-verify` 繞過：post-commit 的全量檢查一樣
會擋下自動推送，只會留下一個推不出去的 commit。

## 開工前先配置（硬規則）

每個 clone 要裝一次 hooks，**未配置前不得開始修改檔案**：

```bash
uv tool install pre-commit        # 若 pre-commit 不在 PATH
sh scripts/git-hooks/install.sh   # 裝 pre-commit + post-commit
```

驗證：`ls .git/hooks/pre-commit .git/hooks/post-commit` 兩檔都在。

## pre-commit（`.pre-commit-config.yaml`，追蹤中）

1. **`build-agents-md`**：`bash scripts/build-agents-md.sh` 把
   `.opencode/prompts/AGENTS.md`（頭）＋其餘 `*.md`（字母排序）組合成
   根目錄 `AGENTS.md`，並 `git add` 暫存。根目錄檔是生成物，
   手改會被覆蓋——只改 fragments。hook 暫存新內容時本次提交會被擋下
   （`files were modified`），直接再 `commit` 一次即含新版。
2. **`markdown-trailing-space`**：Markdown 不得有行尾空白。
3. **`doc-links`**：`docs/` 與 `README.md` 的相對連結必須存在。
4. **`prototype-tests`**：改 `prototype/` 時跑 `scripts/run-tests.sh`（核心狀態機＋CV 版面夾具回歸）。
5. **`secrets`**：無 `files:` 過濾，每次提交必跑。

## post-commit（自動推送，local-only＋追蹤備份）

- 實際生效檔是 `.git/hooks/post-commit`（各 clone 本地，不進版控）；
  追蹤中的 source of truth 是 `scripts/git-hooks/post-commit.sh`，
  兩邊內容保持一致，新 clone 裝一次：`sh scripts/git-hooks/install.sh`。
- 行為：跑 `pre-commit run --all-files` 全量 gate，exit 0 才 `git push`；
  失敗只跳過推送，不會撤銷 commit。
- 不推送測試：`AUTO_PUSH_DRY_RUN=1 sh .git/hooks/post-commit`。

## 常用手動指令

```bash
bash scripts/build-agents-md.sh      # 重建根 AGENTS.md（冪等）
bash scripts/check-doc-links.sh
bash scripts/check-tracked-secrets.sh
pre-commit run --all-files
git status --short
```


---

<!-- source: .opencode/prompts/gotchas.md -->

# Gotchas — 本專案避坑指南

Hard-won pitfalls. Internalize these before touching related code.

## 開發環境

- **先配置 hooks 再動檔**：`sh scripts/git-hooks/install.sh`。
  沒裝 pre-commit 就 commit，等於沒有任何閘門（詳見 git-hooks.md）。
- 攝影機 API 只在 `localhost`／HTTPS 可用；`file://` 開啟會得到空畫面。
  試玩一律走 `python3 -m http.server 8000 -d prototype`。
- 本機 3000 埠常被佔用，靜態伺服器用 8000。

## AGENTS.md 是生成物

- 根目錄 `AGENTS.md` 由 `bash scripts/build-agents-md.sh` 產生，
  手改會被 pre-commit 覆蓋。**只改 `.opencode/prompts/*.md`。**
- hook 重組後會暫存，本次 commit 被擋（`files were modified`）是正常流程，
  再 commit 一次即含新版。

## Mermaid 心智圖

- `tidy-tree` 版面需要 `@mermaid-js/layout-tidy-tree` 註冊；
  一般編輯器不支援時會退回預設版面——用 `docs/design/mindmap-tree.png` 即可。
- 改了 `.mmd` 要重輸 `.png`／`.svg`（指令見 commands-and-operations.md）。

## 企劃書 docx

- **絕不更動範本格式、字型、文字大小**（老師明文要求）。
- 三份 docx 只有 `docs/proposal/期末專題企劃書.docx` 是現行版；
  archive/ 兩份是歷史快照，不要拿來當基底。
- docx 內嵌圖片（心智圖、架構圖）更新後要重新插入，不會自動同步。

## 遊戲邏輯

- 數值散落硬編是最大技術債：一律走 `prototype/data/*.json`。
- 狀態機轉移只在 `core.js`；UI 模組自己改 `state.phase` 會造成
  重新整理後存檔不一致。
- 骰子隨機數要可重現（seed），否則「同題不重複」與測試都無法保證。

## Git

- `git status --short` 先看再動；工作區常有半成品，不要還原或混入。
- 不要 `git commit --no-verify`——post-commit 全量 gate 會擋下自動推送。
- 機密不進版控：`bash scripts/check-tracked-secrets.sh`（always-run）。


---

<!-- source: .opencode/prompts/research-and-citations.md -->

# Research & Citations — 研究與引用規範（HARD rules）

期末專題需要「實做與研究價值」；研究部分的每一句論斷都必須有可查證的
文獻支撐。本節是硬規則。

## 引用紀律

- **查證過才能寫**：標題、作者、年份、出版處、DOI 必須實際查證
  （出版社頁面、DOI 官網、Google Scholar）。查不到就不要寫；
  絕對不捏造 DOI、卷期、頁碼。
- 書目一改就要同步 `docs/research/references.bib`（BibTeX），
  正文用 (Author, Year) 對應，key 一致。
- 區分「已查證」與「待查證」：待查證的放 `docs/research/TODO-refs.md`，
  不混進正式文件。

## Zotero MCP（`http://127.0.0.1:23120/mcp`）

可用工具（26 個）：

- `search_library`（參數是 `q`／`title`／`yearRange`，不是 `query`）、
  `search_fulltext`、`semantic_search`（語意向量已建索引）、`find_similar`。
- `get_item_details`／`get_item_abstract`／`get_content`（全文）。
- `export_bibliography`（BibLaTeX/BibTeX/CSL-JSON，需 Better BibTeX）。
- `get_citation`／`list_citation_styles`（CSL 引用格式）。

連不上＝Zotero 沒開，提醒使用者啟動 Zotero 後重試，不要假裝搜尋結果。
注意：本機館藏主題若與題目無關（例如只有 LLM/Agent 論文），**改用網路搜尋**
建立文獻基礎，並註明出處。

### 寫入文獻（MCP 無新增條目工具時）

MCP 只有 `create_collection`／`add_items_to_collection`，**沒有新增條目的工具**；
新增條目走 **Zotero Connector API**（`127.0.0.1:23119`，需帶
`X-Zotero-Connector-API-Version: 3`）：

1. 書目資料先從 **OpenAlex** 依 DOI 取回（Crossref 易限流 429；C&E 的
   source id 是 `S4210172634`、ISSN `0360-1315`）。
2. `POST http://127.0.0.1:23119/connector/saveItems`，payload：
   `{ url, items: [{ itemType, title, creators, publicationTitle, volume,
   pages, date, DOI, abstractNote, tags }] }`，成功回 `201`。
3. 用 `search_library`（`q` 傳 DOI）取回 itemKey。
4. `add_items_to_collection` 歸檔 → `get_collection_items` 驗證筆數。

注意：`create_collection` 等寫入操作需先在 Zotero 外掛開啟
**Write Operations**（Tools → Add-ons → Zotero MCP Plugin → Preferences）；
被擋時提示使用者開啟，不要改用其他方式繞過。Connector 無建分類端點
（探測 `/connector/createCollection` 等皆 404），分類只能靠 MCP。

## 研究文件位置

| 檔案 | 內容 |
|---|---|
| `docs/research/literature-review.md` | 文獻回顧（分主題）＋研究缺口 |
| `docs/research/research-design.md` | RQ、假設、設計、測量工具、分析方法 |
| `docs/research/annotated-bibliography.md` | 逐筆註解書目 |
| `docs/research/references.bib` | BibTeX |

## 與實作的連結

- 研究設計決定的量表／題目，要落到 `prototype/data/` 與問卷文件；
  不做「文件寫一套、系統做一套」。
- 引用的學習理論（遊戲式學習、AR 教育成效）要在 `docs/gameplay/`
  標註對應的遊戲機制，讓文獻與設計互相印證。


---

<!-- source: .opencode/prompts/rules-and-conventions.md -->

# Rules & Conventions — 本專案強制性規範

You are working in the 大富翁 AI 通識教育 期末專案 repository. These are HARD
rules that must be followed on every change. If a rule blocks you, stop and
ask rather than breaking it.

## 前置：先配置品質閘門（每次任務的第一步）

在修改任何檔案之前，先確認（缺了就先補，補完才能行動）：

```bash
test -f .pre-commit-config.yaml                 # 1. 設定檔存在
test -x .git/hooks/pre-commit || pre-commit install   # 2. pre-commit 已裝
test -x .git/hooks/post-commit || sh scripts/git-hooks/install.sh  # 3. auto-push hook 已裝
```

若 `pre-commit` 不在 PATH：`uv tool install pre-commit` 後重跑安裝腳本。
**沒做到這三件事就開始改檔＝違反規範。** 使用者明確說「跳過 hooks」才可略過。

## Project Context

- 使用繁體中文撰寫所有文件、註解說明與使用者可見文字。
- 這是純靜態專案：**不引入 build 依賴**（無 npm、無 bundler、無框架）。
  原型用原生 HTML/CSS/JS，可直接以靜態伺服器開啟。
- 企劃書 docx 的格式、字型、文字大小由老師範本決定，**不改範本格式**；
  只增刪內容文字與圖片。

## Git Workflow

- 動手前先 `git status --short`；工作區常有進行中的半成品，不要還原或混入。
- 提交走 `git commit`（hooks 會重組 AGENTS.md 並暫存）；**不要用 `--no-verify`**
  —— post-commit 全量檢查一樣會擋下自動推送，只會留下推不出去的 commit。
- 分支：`main` 為主線；新功能開 `feat/<slug>`，完成後併回 main。

## 文件規範

- Markdown 一律 LF、無行尾空白；標題層級不跳級。
- 相對連結必須真實存在（`scripts/check-doc-links.sh` 會擋）。
- 圖檔源檔（`.mmd` / `.html`）與輸出圖（`.png` / `.svg`）同放 `docs/design/`，
  改了源檔就要重輸出圖。
- 研究引用：書目只寫查證過的，同步到 `docs/research/references.bib`。

## 程式碼規範（prototype/）

- 先看最接近的既有模組，延伸既有模式，不平行造一套。
- 不為小功能引入新函式庫；3D 用 Three.js、影像用 OpenCV.js 均為既有技術選型。
- 遊戲規則的數值（GPU、價格、題目分級）以 `prototype/data/*.json` 為唯一來源，
  不在程式碼裡硬編魔法數字。
- 不聲稱某功能「完成」而不跑對應檢查；沒跑的檢查要明講。

## Verification Before Final Response

- `git status --short` ＋ 檢查相關 diff。
- 改了 `.opencode/prompts/`：跑 `bash scripts/build-agents-md.sh`。
- 改了 `prototype/`：`python3 -m http.server 8000 -d prototype` 開起來確認無 console 錯誤。
- 改了 `docs/`：跑 `bash scripts/check-doc-links.sh`。
- 最後 `pre-commit run --all-files`。


---

<!-- source: .opencode/prompts/tokens-and-styling.md -->

# Tokens & Styling — 樣式規範

`prototype/css/tokens.css` 是唯一的設計 token 來源；其餘樣式檔只用 token，
不重複定義顏色／間距。

## Token（語意化）

- 色彩：`--c-bg` `--c-surface` `--c-text` `--c-muted` `--c-accent`
  `--c-success` `--c-danger` `--c-gold`（GPU）等語意名，不做 `blue-500` 這類
  色票名。
- 間距：`--sp-1`～`--sp-8`（4px 基準）；圓角 `--r-sm/md/lg`；
  字級 `--fs-sm/md/lg/xl`。
- 字型：系統字型棧 `"Noto Sans CJK TC", "Noto Sans TC", system-ui, sans-serif`
  （與心智圖、企劃書一致），**不 import 新字型**。
- 金色系只給 GPU／資產數字；紅綠只給答對答錯與破產，不做裝飾性使用。

## Usage Rules

- 不寫死 hex／rgb／rgba，一律用 `var(--…)`。
- 不加 inline style 控制顏色、間距、字級、圓陰（量測類執行期數值除外）。
- 金額、時間、題號用 `font-variant-numeric: tabular-nums`。
- 不做巢狀卡片、裝飾光斑、隨機漸層；一頁一個主色調。
- 棋盤格位的型別顏色（填空／算力站／機會／命運／充電）在 `tokens.css`
  定義一組 `--tile-*`，board.js 只掛 class。

## 響應式

- 桌機優先（本專案主要情境是投影／共用螢幕），最低支援 1024×768。
- 棋盤用 `aspect-ratio` 縮放，格位文字用 `clamp()`，不出現橫向捲動。


---

<!-- source: .opencode/prompts/ui-ux-quality.md -->

# UI/UX Quality Bar — 遊戲介面品質標準

UI/UX work must improve task completion, readability, and trust. Do not treat
"deep UI/UX optimization" as cosmetic restyling.

## 遊戲流程 UX

- **一畫面一主行動**：擲骰階段只有「擲骰」可按；答題階段只有答案欄與送出。
  其他控制降為 disabled 並說明原因（「等待其他玩家」）。
- 現在誰的回合、下一步做什麼，必須一眼可見（當前玩家高亮＋提示列）。
- 每個重要狀態都要有設計過的表面：載入中、空狀態、錯誤、離線、
  攝影機權限被拒、辨識失敗、存檔毀損、遊戲結束。
- 微文案用自然繁體中文、簡短具體；術語（GPU、算力站）首次出現給一句白話。

## 答題體驗

- 送出答案後 100ms 內給視覺回饋；解析直接顯示，不藏在 tooltip。
- 答錯不羞辱玩家：說明文氣是「這個觀念常被誤解」，配 `--c-danger` 只用於
  數字與圖示。
- 分級題（level 1-3）在題目前以「基礎／進階／挑戰」標示，獎勵金額同屏可見。

## 共玩場景（投影／多人圍看）

- 字級下限：正文 16px、關鍵數字（GPU、骰點）24px 以上；
  距離 2 公尺可讀是實用標準。
- 回合切換、抽卡結果等全桌都該看到的事件，用全螢幕橫幅（banner）宣告，
  不只顯示在側欄。
- 不依賴顏 alone傳達資訊：格位型別同時有圖示＋文字標籤。

## 完成度聲明

- 不聲稱 UI 完成而不跑檢查；沒跑的要明講哪些沒跑。


---

<!-- source: .opencode/prompts/vibe-coding-flow.md -->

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


---

<!-- source: .opencode/prompts/work-items-flow.md -->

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

