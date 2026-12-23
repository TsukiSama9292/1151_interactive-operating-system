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
- **Stack**: Next.js（App Router、TypeScript）＋ pnpm、Three.js、OpenCV.js；**無後端**
- **Repo**: GitHub `TsukiSama9292/1151_interactive-operating-system`
- **Always verify**: `git status --short` before editing

### 目錄結構

```
src/app/           Next.js App Router 頁面與全域樣式
src/components/    React 元件（棋盤、面板、按鈕）
src/lib/           純函式核心（狀態機、flow、vision、AR 規格、storage）
src/data/          唯一資料來源 JSON（題庫、卡片、棋盤、設定、視覺）
src/tests/         Vitest 單元／元件測試
e2e/               Playwright 端到端測試
docs/              企劃書、設計、玩法、研究、開發紀錄
scripts/           build-agents-md.sh、檢查腳本、git hooks
.agents/skills/    agent 技能
.opencode/prompts/ AGENTS.md 生成片段（本目錄）
.scratch/          grilling→spec→tickets 工作區（archive/ 存已完成）
```

### 常用指令

```bash
pnpm install                 # 安裝依賴（唯一套件管理）
pnpm dev                     # 本機開發伺服器（http://localhost:3100）
pnpm build && pnpm start     # 正式建置與啟動（http://localhost:3100）
pnpm test                    # Vitest 單元／元件測試
pnpm e2e                     # Playwright 端到端測試
pnpm typecheck && pnpm lint  # TypeScript／ESLint
pre-commit run --all-files   # 全量閘門
bash scripts/build-agents-md.sh
```

### 研究與文獻

- `docs/research/` 是文獻背景；本 PoC **不執行**前後測問卷與學習成效分析。
- Zotero MCP（`http://127.0.0.1:23120/mcp`）可查館藏；新增條目走 Connector API
  （`127.0.0.1:23119/connector/saveItems`），書目先從 OpenAlex 依 DOI 查證。

### Hard rule：先配置好品質閘門，才能開始行動

任何修改檔案／提交的任務開始前，AI 必須先確認（缺了就先補上，再動手）：

1. `.pre-commit-config.yaml` 存在；
2. `.git/hooks/pre-commit` 已安裝（`pre-commit install`）；
3. `.git/hooks/post-commit` 已由 `sh scripts/git-hooks/install.sh` 安裝。

未完成就直接改檔＝違反本專案規範。使用者明確說「跳過 hooks」才可略過。

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->


---

<!-- source: .opencode/prompts/accessibility.md -->

# Accessibility — 無障礙與互動規範

## Standards

- Target WCAG 2.2 AA（作為 AI 通識教材，無障礙是 SDG 10 的實質承諾）。
- Semantic HTML first; add ARIA only when native semantics are insufficient.

## 遊戲操作

- 主要流程（擲骰、答題、事件、抽卡）必須可純鍵盤操作；
  棋盤格位以方向鍵巡覽、Enter 選擇（攝影機不可用時的主要替代路徑）。
- 觸控目標至少 44px；icon-only 按鈕要有 `aria-label` 與可見 focus ring。
- 不移除 focus ring；焦點順序＝回合流程順序。

## 答題與回饋

- 題目區 `role="status"` `aria-live="polite"`，答案公布後螢幕閱讀器會朗讀。
- 答對／答錯不只用顏色：加圖示＋文字（「答對 +2 GPU」）。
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

本專案無後端、無 API 層。所有持久化資料都是 `src/data/` 下的 JSON 檔
＋瀏覽器 `localStorage`。這些是 HARD rules；被規則擋住時停下來問，不要破壞。

## JSON 資料檔（唯一資料來源）

| 檔案 | 內容 |
|---|---|
| `src/data/questions.json` | 分級題庫：id、kind(一律 choice)、text、options（A–D 四選項）、correctOptionId、level(1-3)、topic、hint、explanation、sdg、videoId、source（資料來源與網址） |
| `src/data/videos.json` | 教學影片 13 支：id（v01–v13）、topic、title、description、youtubeId、startSeconds、endSeconds、timeRange、url（經 `src/lib/videos.ts` 查詢、`videoEmbedUrl` 組出 YouTube 嵌入網址） |
| `src/data/cards.json` | 機會／命運迷因效果卡 21 張：id（`card-meme-01`～`21`）、deck（chance 10／fate 11）、status（一律 active，無備用卡）、topic、title、effect（只有 `gpu` 固定整數，值域 `config.cardGpuMin`～`cardGpuMax`）、explanation（繁中、先翻迷因再講素養）、imageId |
| `src/data/card-assets.json` | 卡牌圖片清單：id、cardId、path（WebP）、kind（meme）、title、credit、sourceNote（可代替 sourceUrl，不得捏造 URL）、rights（classroom-use）、alt、bytes（與 3D 素材 manifest 分離；經 `src/lib/card-assets.ts` 查詢，缺圖時面板以真實文字完成套用） |
| `src/data/board-map.json` | 整張棋盤地圖登記：webPath、printPath、webBytes、printBytes、boardRect（原圖 px 外框）、gridX/gridY、cellRects（逐格矩形）、tiles（20 格縮圖路徑與 bytes）（經 `src/lib/board-map.ts` 查詢，供 2D 整圖背景、列印鋪圖與小地圖縮圖；原圖 `board-map.jpg` 不進版控,由 `scripts/convert_board_map.py` 轉檔） |
| `src/data/tile-art.json` | 格位插畫登記 20 張：tileIndex、id、sourceFile（地圖.zip 原檔名）、path（runtime WebP）、printPath（列印 JPEG）、kind（tile-art）、credit、sourceNote、rights（original，專案原創）、alt、bytes、printBytes（經 `src/lib/tile-art.ts` 查詢，供 2D／3D／列印共用） |
| `src/data/board.json` | 棋盤 20 格：index、type、level（題目格）、effect/knowledge（事件格） |
| `src/data/config.json` | 遊戲常數：initialGPU=3、questionReward、wrongPenalty … |
| `src/data/vision.json` | ArUco 字典、ID 範圍、角標參考座標、多幀門檻、缺角重試的前處理參數 |
| `src/data/fixture.json` | 合成測試夾具描述（測試用，不進遊戲邏輯） |
| `src/data/assets.json` | 3D 素材 manifest：id、kind、path、作者、授權、來源、bytes、用途（經 `src/lib/assets.ts` 依 id 讀取，契約測試核對檔案與授權清單） |
| `src/data/ar-characters.json` | 玩家 1–4「範例人物」GLB：playerIndex、name、path、fit（路徑在 `public/assets/models/ar-characters/`，GLB 隨 repo 版控但只作造型範例、不宣稱開源授權，刻意不列入 CC0 `assets.json`；經 `src/lib/ar-characters.ts` 查詢、URL 走 `publicUrl`，缺檔沿用程序化探險員） |

規則：

- **程式碼不得硬編遊戲數值**；一律從上表 JSON 讀取（遊戲資料經 `src/lib/data.ts`、二值素材 manifest 經 `src/lib/assets.ts` 依 id 取用，不硬編路徑）。
- 每筆資料要有穩定的 `id`（字串），程式以 id 引用，不用陣列索引。
- 範例人物 GLB 隨 repo 版控但不是 CC0 素材：不得補進 `assets.json` 或宣稱為 MIT／開源授權，
  文件只稱「範例人物」；缺檔時遊戲仍必須完整可玩。
- 答案判定集中在 `src/lib/ui.ts` 的 `isCorrectAnswer`：全部題目皆為四選一選擇題，
  以 `correctOptionId` 比對選項 id（去除首尾空白、忽略大小寫），不接受填空答案；
  核心與 UI 共用同一個函式。
- 題目必須帶 `level`、`topic`、`hint` 與 `videoId`，缺一不可；`videoId` 必須在 `videos.json` 存在。
- 影片起訖秒數一律取自 `videos.json` 的 `startSeconds`／`endSeconds`，不在元件硬編 YouTube id 或時間。
- 新增題目／卡片時同步檢查 `docs/gameplay/` 規則文件。

## localStorage 玩家狀態

- 主存檔 key：`monopoly-ai-save-v4`（版本化；v1／v2／v3 不遷移、直接丟棄舊存檔）。
- 撤回快照 key：`monopoly-ai-undo-v4`；內容為最多 12 筆的狀態快照陣列。
- 畫質偏好 key：`monopoly-ai-quality-v1`（與遊戲存檔分離）；結構 `{ mode: "auto" | "high" | "medium" | "low" }`，
  格式不合法時回 `auto`；清除存檔不重置此偏好。
- 主存檔結構：`{ players[], bank, turnIndex, turnSeq, phase, deckState, rngSeed, pending, savedAt }`；
  `deckState` 只含 `chance`／`fate` 兩副牌，`pending` 可為 `quiz`／`card`；不得含 `sharedRisk`、
  `stats.choices`、`stats.crises`、`deckState.crisis` 或 `PHASE.CRISIS`（出現即視為舊 v3 形狀丟棄）。
- `pending.kind === "card"` 時卡片必須符合固定效果契約（只有 `effect.gpu` 整數且在
  `config.cardGpuMin`～`cardGpuMax` 內，不得帶 `options`／`outcomes`）；重新整理回到同一張待套用卡片。
- `pending.kind === "quiz"` 可帶 `hintUsed: true`（選填布林）：開啟影片提示即寫入並立刻存檔，
  答對獎勵折半四捨五入；重新整理不得重置為未使用，也不推入撤回快照。
- **不存任何個人資訊**；無帳號、無 Cookie、無分析追蹤。
- 讀取時做 schema 檢查：版本不符或欄位缺失 → 丟棄存檔回到初始狀態；
  主存檔被丟棄時一併清除撤回快照，避免還原到另一場舊局。
- 只能在客戶端讀寫（Next.js 中於 client component 的 effect／事件裡操作）。

## 模組邊界

- `src/lib/` 是純函式核心，可單獨測試；React 元件只負責呈現與事件接線。
- 若日後真的需要後端，JSON 讀取層必須集中在單一模組，只換該模組實作。


---

<!-- source: .opencode/prompts/authentication.md -->

# State & Permission — 狀態、權限與隱私邊界

本專案無帳號、無後端、無登入。這裡的「permission」指**攝影機權限**與
**資料邊界**，都是 HARD rules。

## 攝影機（getUserMedia）

- 只在使用者**主動點擊「開啟相機」**時才呼叫 `getUserMedia`，
  不在頁面載入或 SSR 時自動索取權限。
- 相關程式必須是 client component（Next.js `'use client'`），不得在 server 端執行。
- 權限被拒／裝置不存在時：顯示可理解的中文錯誤與補救指引
  （「請允許攝影機，或改用滑鼠點選格位」），遊戲不得中斷。
- 關閉辨識或離開頁面時，呼叫所有 track 的 `stop()` 釋放攝影機。
- 攝影機畫面**只留在瀏覽器記憶體**：不截圖、不上傳、不寫 localStorage。

## 資料邊界（隱私）

- 不收集任何玩家個資；無帳號、無 Cookie、無分析追蹤。
- localStorage 只存遊戲狀態（見 api-design.md），提供「清除存檔」按鈕。
- 所有第三方套件（Three.js／OpenCV.js）由 pnpm 安裝於本機，
  遊戲進行中不需連網。

## 無障礙權限情境

- 攝影機不可用者必須能完整玩完遊戲（滑鼠點格、鍵盤方向鍵＋Enter）。
- `prefers-reduced-motion` 時停用 AR 動畫，只保留狀態更新。


---

<!-- source: .opencode/prompts/commands-and-operations.md -->

# Commands & Operations — 操作流程與指令

Use the narrowest command set that matches the touched surface.

## 品質閘門（每個 clone 裝一次）

```bash
pnpm install
uv tool install pre-commit  # 僅供安裝 pre-commit，非套件管理
sh scripts/git-hooks/install.sh
pre-commit run --all-files
```

## 開發與建置

```bash
pnpm dev                 # 開發伺服器：http://localhost:3100
pnpm dev:restart         # 停止既有 dev server 後重新啟動
pnpm dev:stop            # 只停止 dev server
pnpm build && pnpm start # 建置與正式啟動（http://localhost:3100）
pnpm test                # Vitest（單元＋元件）
pnpm e2e                 # Playwright 端到端
pnpm typecheck           # tsc --noEmit
pnpm lint                # ESLint
```

- Next.js 無 build 步驟以外的打包指令；不用 vite CLI、webpack CLI。
- 首次跑 E2E 需 `pnpm exec playwright install chromium`。
- 本機 dev 與 `pnpm start` 都固定 `3100`，同一時間只能跑一個。
  Next.js 16 的 dev lock 以專案目錄為單位
  （`.next/dev/lock`），同目錄同時只能有一個 dev server；`pnpm dev` 已有
  lock 偵測，重複執行會提示既有 server，要重啟用 `pnpm dev:restart`，
  不要直接再開第二個 `next dev`。臨時換埠用 `DEV_PORT=3101 pnpm dev`。

## 文件

```bash
bash scripts/build-agents-md.sh
bash scripts/check-doc-links.sh
bash scripts/check-tracked-secrets.sh
```

## 企劃書 docx

- 內容只改 `docs/proposal/期末專題企劃書.md`，再執行 `uv run scripts/build_proposal_docx.py`
  由原始範本重新產生同資料夾的 `期末專題企劃書.docx` 與 `期末專題企劃書.pdf`；**不手改這兩個輸出檔**。
- 原始範本 `docs/proposal/archive/期末專題企劃書_原始範本.docx` 唯讀，腳本以 SHA-256 鎖定；
  舊版一律查 git 歷史，不另存副本。
- 輸出 PDF 需要 LibreOffice 與標楷體；只要 docx 可加 `--no-pdf`。
- **不改老師範本格式（字型、大小、表格樣式）**，只增刪內容與圖片。

## Verification Before Final Response

- `git status --short` ＋ 檢查相關 diff。
- 改 prompts → `bash scripts/build-agents-md.sh`。
- 改 `src/` → `pnpm test`／`pnpm typecheck`／`pnpm lint`；改 E2E → `pnpm e2e`。
- 全部結束 → `pre-commit run --all-files`。


---

<!-- source: .opencode/prompts/components.md -->

# Components — React 元件與模組所有權

本專案是 **Next.js App Router ＋ TypeScript** 的 React 專案；沒有自造框架。

## 職責劃分

| 位置 | 職責 |
|---|---|
| `src/app/` | 頁面、layout、全域樣式；需要攝影機／localStorage 的頁面標 `'use client'` |
| `src/components/` | React 元件（棋盤、骰子、題目面板、卡片面板、AR canvas） |
| `src/lib/` | 純函式：core 狀態機、flow 事件整合、vision、ar-render／ar-scene／ar-content、undo 快照、storage |
| `src/data/` | JSON 資料唯一來源，用 import 讀取 |
| `src/tests/` | Vitest 單元與 Testing Library 元件測試 |
| `e2e/` | Playwright 端到端測試 |

## Extraction Rules

- 同樣的 UI 模式出現兩次才抽共用元件；不預先抽象。
- 跨模組只透過 `src/lib/` 的狀態與 `src/data/` 的資料互動；
  視覺／AR 模組不得直接改遊戲狀態，只能回事件資料給上層。
- 新增模組前先檢查既有模組是否已涵蓋；功能重疊是 code-review 的退回理由。

## 渲染規則

- 狀態變更 → React 重新 render；不做散落各處的手動 DOM patch。
- 需要使用 `window`／`document`／`navigator.mediaDevices` 的模組只能在 client 端載入。
- 動畫（骰子、翻卡、AR）不阻塞狀態機；特效可跳過、不影響結算。
- SSR 時不得讀取 localStorage 或呼叫 getUserMedia。


---

<!-- source: .opencode/prompts/database-design.md -->

# Game Core Design — 遊戲核心狀態機（HARD rules）

對應企劃書第四節（三）遊戲核心層。核心邏輯集中在
`src/lib/core.ts`（純函式、可測試），不碰 React、DOM、WebGL、攝影機。

## 狀態機（唯一合法的流程）

```
WAIT_ROLL → MOVING → TRIGGER_TILE
                         ├─ 事件格 ──────────────→ SETTLE → next player → WAIT_ROLL
                         ├─ QUIZ ──→ SETTLE → next player → WAIT_ROLL
                         ├─ CARD ──→ SETTLE → next player → WAIT_ROLL
                         └─(玩家破產或銀行沒有 GPU)→ GAME_OVER
```

- `phase` 只能依上圖轉移；非法轉移（例如結算中擲骰、`CARD` 中抽卡）直接丟例外。
- 每次轉移後立刻存檔（client 端 `localStorage`），保證重新整理可續玩。
- 「暫停一回合」「前進 N 格」等效果只由事件格觸發；卡牌只影響 GPU（固定效果，
  值域 `config.cardGpuMin`～`cardGpuMax`），沒有選項、共享風險或合作危機。
- 卡牌套用：正值由銀行撥付（不足只撥剩餘）、負值繳回銀行（最多扣到 0）；
  任一玩家歸零或銀行沒有 GPU 時立即 `GAME_OVER`，否則直接 `SETTLE` 並換手。

## GPU 結算（數值來自 config.json，不硬編）

- 全場固定 30 GPU 銀行制（1 張紙片 = 1 GPU），初始每人 3 GPU；經過或停留 GO 都不給 GPU。
- 題目答對 +1／+2／+3（基礎／進階／挑戰）、答錯 −1；事件格 +2／+2／+3／−2／暫停／入監。
- 作答策略可選穩健或算力加碼（倍率取自 `config.wagerMultiplier`，預設 2）。
- 使用影片提示後答對：先套用加碼倍率再折半四捨五入（`hintedReward`），答錯罰則不變；
  規則只信 `pending.hintUsed`，不信任 UI 傳入的旗標。
- 兩種情況立即結束：任一玩家破產（GPU 歸零）、銀行沒有 GPU 可以發放（剩 0）；
  勝負比 GPU → 答對題數 → 再同比並列。
- 題目格固定 3 基礎／4 進階／3 挑戰，踩到才從同 level 未出過題庫抽題。

## CV 事件整合

- CV 路徑要求棋子落點等於骰子結果，避免誤判把棋子誤認成另一格而觸發錯誤事件。
- 手動確認／手動選格可指定任意格，但仍必須走核心函式轉移。

## 題目判定

- 同一局同題不重複（用 `rngSeed` 決定抽題順序，可重現、可測試）。
- 答錯顯示一句 `explanation`，記錄到 `player.stats`（答對數、錯題清單、
  各 topic 表現）；答錯後可選擇播放複習影片，不影響罰則與統計。
- 作答前可展開影片提示（`question.videoId` 對應 `videos.json`＋`question.hint`）；
  開啟即標記使用並存檔，仍可繼續作答但答對獎勵依上述折半規則。

## 測試邊界

- `src/tests/` 用 Vitest；覆蓋狀態機合法轉移、破產結算、同分裁決、
  題目不重複、卡效果排程、CV 事件一致性。
- `src/lib/core.ts` 不得 import React／DOM／WebGL／camera；違反即測試失敗。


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
3. **to-tickets** — Split spec into vertical-slice tickets, ONE file each:
   `.scratch/<feature-slug>/issues/<NN>-<slug>.md` (numbered from 01).
   Present, iterate until approved, then write.
4. **implement & tdd** — TDD is the default for game logic (GPU 結算、回合狀態機、
   題目判定)；UI 與視覺可先做後補測試。Each ticket: tests first → minimal
   implementation → full suite green → **code-review before commit** → commit
   （hooks 自動重組 AGENTS.md 並在全量通過後 auto-push）。
5. **code-review** — TWO parallel subagents per ticket:
   - Standards agent: repo conventions（繁中、pnpm/Next.js、數值集中 data/）+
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
uv tool install pre-commit  # 僅供安裝 pre-commit，非套件管理
sh scripts/git-hooks/install.sh   # 裝 pre-commit + post-commit
```

驗證：`ls .git/hooks/pre-commit .git/hooks/post-commit` 兩檔都在。

## pre-commit（`.pre-commit-config.yaml`，追蹤中）

1. **`build-agents-md`**：`bash scripts/build-agents-md.sh` 重組根 AGENTS.md 並暫存。
   根目錄檔是生成物，手改會被覆蓋——只改 fragments。
2. **`markdown-trailing-space`**：Markdown 不得有行尾空白。
3. **`doc-links`**：`docs/` 與 `README.md` 的相對連結必須存在（改 `AGENTS.md` 亦會觸發，但實際掃描範圍仍為 `docs/` 與 `README.md`）。
4. **`src-tests`**：改 `src/` 或套件與設定檔時跑 `pnpm test`（Vitest）、`pnpm typecheck`、`pnpm lint`；**不跑 E2E**，改 `e2e/` 請手動 `pnpm e2e`。
5. **`secrets`**：無 `files:` 過濾，每次提交必跑。

## post-commit（自動推送）

- 實際生效檔是 `.git/hooks/post-commit`（各 clone 本地，不進版控）；
  追蹤中的 source of truth 是 `scripts/git-hooks/post-commit.sh`。
- 行為：跑 `pre-commit run --all-files` 全量 gate，exit 0 才 `git push`；
  失敗只跳過推送，不會撤銷 commit。
- 不推送測試：`AUTO_PUSH_DRY_RUN=1 sh .git/hooks/post-commit`。

## 常用手動指令

```bash
bash scripts/build-agents-md.sh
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
  沒裝 pre-commit 就 commit，等於沒有任何閘門。
- 唯一套件管理是 **pnpm**；不要混用 npm／yarn 或手動塞 vendor 檔。
  （唯一例外：Draco 解碼器三檔在 `public/assets/vendor/draco/`，自 three.js 範例複製並進版控，
  保證離線與容器執行期無 CDN 依賴；授權見 `docs/legal/asset-licenses.md`。新增其他 vendor 檔須比照記錄。）
- Next.js 用 `pnpm dev`（localhost:3100）；不要再開 `python3 -m http.server`。
- 同一個專案目錄只能有一個 `next dev`（`.next/dev/lock`，與埠號無關）。
  重複啟動會 exit 1；用 `pnpm dev:restart` 重啟、`pnpm dev:stop` 停止。
- `pnpm dev` 與 `pnpm start` 都固定 `3100`，同一時間只能跑一個。
- `pnpm build` 會改寫 `tsconfig.json` 的 `include`（加 `.next/dev/types`），屬正常。
- `next dev` 會把 `next-env.d.ts` 的 import 指向 `.next/dev/types`，`next build`
  會改回 `.next/types`；兩者都是生成物，不要手改。
- 套件 peer 衝突：Next 16 的 ESLint 外掛與 TypeScript 7／ESLint 10 不相容，
  用 TypeScript 5.9／ESLint 9。

## AGENTS.md 是生成物

- 根目錄 `AGENTS.md` 由 `bash scripts/build-agents-md.sh` 產生；
  手改會被 pre-commit 覆蓋。**只改 `.opencode/prompts/*.md`。**

## Next.js / React

- 使用 `window`／`document`／`localStorage`／`getUserMedia` 的元件要 `'use client'`。
- SSR 期間不可讀 localStorage 或索取攝影機；放在 effect／事件處理裡。
- CSS 的設計 token 只有一份（`src/styles/tokens.css`），由 layout 的全域樣式引入。
- 不引入 Tailwind／CSS-in-JS；不引入第二個打包工具。

## 遊戲邏輯

- 數值散落硬編是最大技術債：一律走 `src/data/*.json`。
- 狀態機轉移只在 `src/lib/core.ts`；UI 自己改 phase 會造成存檔不一致。
- 骰子與抽題用可重現的 `rngSeed`，否則「同題不重複」與測試都無法保證。
- CV 路徑要比對骰子落點；手動覆蓋才允許任意格。

## 測試

- `pnpm test` 是 Vitest；需要 DOM 的測試檔加 `// @vitest-environment jsdom`。
- `pnpm e2e` 是 Playwright；首次需 `pnpm exec playwright install chromium`。
- E2E 必須有明確斷言與非零退出，不可只印 JSON。

## Git

- `git status --short` 先看再動；不要還原或混入半成品。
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

- 研究設計決定的題目／量表構面，若未來採用才落到 `src/data/`；
  本 PoC 不執行量表，不做「文件寫一套、系統做一套」。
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
test -f .pre-commit-config.yaml
test -x .git/hooks/pre-commit || pre-commit install
test -x .git/hooks/post-commit || sh scripts/git-hooks/install.sh
```

若 `pre-commit` 不在 PATH：用 `uv tool install pre-commit` 安裝（僅供安裝 pre-commit，非套件管理），再重跑安裝腳本。
**沒做到這三件事就開始改檔＝違反規範。** 使用者明確說「跳過 hooks」才可略過。

## Project Context

- 使用繁體中文撰寫所有文件、註解說明與使用者可見文字。
- 框架是 **Next.js App Router ＋ TypeScript**，**唯一套件管理是 pnpm**；
  不得引入第二個框架、monorepo、後端或獨立打包工具。
- 無後端、無帳號、無資料庫；OpenCV.js／Three.js 由 pnpm 安裝，離線時可本機執行。
- 企劃書 docx 的格式、字型、文字大小由老師範本決定，**不改範本格式**。

## Git Workflow

- 動手前先 `git status --short`；不要還原或混入他人半成品。
- 提交走 `git commit`（hooks 會重組 AGENTS.md 並跑全量檢查）；**不要用 `--no-verify`**。
- 分支：`main` 為主線；新功能開 `feat/<slug>`，完成後併回 main。
- post-commit 在全量 gate 通過後自動 push；失敗只跳過 push，不撤銷 commit。

## 文件規範

- Markdown 一律 LF、無行尾空白；標題層級不跳級；相對連結必須存在。
- 研究引用只寫查證過的，同步 `docs/research/references.bib`。
- 研究文件僅背景，本 PoC 不執行前後測問卷。

## 程式碼規範

- 先看最接近的既有模組，延伸既有模式，不平行造一套。
- 核心純函式集中在 `src/lib/`，**不 import React／DOM／相機**。
- 遊戲規則數值（GPU、價格、題目分級）以 `src/data/*.json` 為唯一來源。
- 不聲稱某功能完成而不跑對應檢查；沒跑的要明講。

## Verification Before Final Response

- `git status --short` ＋ 檢查相關 diff。
- 改 `.opencode/prompts/` → `bash scripts/build-agents-md.sh`。
- 改 `src/` → `pnpm test`、`pnpm typecheck`、`pnpm lint`；改 E2E → `pnpm e2e`。
- 改 `docs/` → `bash scripts/check-doc-links.sh`。
- 全部結束 → `pre-commit run --all-files`。


---

<!-- source: .opencode/prompts/tokens-and-styling.md -->

# Tokens & Styling — 樣式規範

`src/styles/tokens.css` 是唯一的設計 token 來源，由 `src/app/layout.tsx`
的全域樣式引入；其餘樣式檔只用 token，不重複定義顏色／間距。

## Token（語意化）

- 色彩：`--c-bg` `--c-surface` `--c-text` `--c-muted` `--c-accent`
  `--c-success` `--c-danger` `--c-gold`（GPU）等語意名，不做 `blue-500` 這類色票名。
- 間距：`--sp-1`～`--sp-8`（4px 基準）；圓角 `--r-sm/md/lg`；字級 `--fs-sm/md/lg/xl`。
- 字型：系統字型棧 `"Noto Sans CJK TC", "Noto Sans TC", system-ui, sans-serif`，
  **不 import 新字型**。
- 金色系只給 GPU／資產數字；紅綠只給答對答錯與破產，不做裝飾性使用。

## Usage Rules

- 不寫死 hex／rgb／rgba，一律用 `var(--…)`；JS 需要顏色時讀 CSS 自訂屬性。
- 不加 inline style 控制顏色、間距、字級、圓陰（量測類執行期數值除外）。
- 金額、時間、題號用 `font-variant-numeric: tabular-nums`。
- 不做巢狀卡片、裝飾光斑、隨機漸層；一頁一個主色調。
- 棋盤格位型別顏色在 tokens.css 定義一組 `--tile-*`，元件只掛 class。

## 響應式

- 桌機優先（投影／共用螢幕），最低支援 1024×768。
- 棋盤用 `aspect-ratio` 縮放，格位文字用 `clamp()`，不出現橫向捲動。
- 不引入 Tailwind 或 CSS-in-JS。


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
- 微文案用自然繁體中文、簡短具體；術語（GPU）首次出現給一句白話。

## 答題體驗

- 送出答案後 100ms 內給視覺回饋；解析直接顯示，不藏在 tooltip。
- 答錯不羞辱玩家：說明文氣是「這個觀念常被誤解」，`--c-danger` 只用於
  數字與圖示，並加「答錯」文字。
- 分級題在題目前以「基礎／進階／挑戰」標示，獎勵金額同屏可見。

## 共玩場景（投影／多人圍看）

- 字級下限：正文 16px、關鍵數字（GPU、骰點）24px 以上；距離 2 公尺可讀。
- 回合切換、抽卡結果等全桌事件用全螢幕橫幅（banner）宣告。
- 不依賴顏色單獨傳達資訊：格位型別同時有圖示＋文字標籤。

## 元件與測試

- 用 React 元件封裝重複 UI；Testing Library 驗證關鍵互動與可見文字。
- 不聲稱 UI 完成而不跑檢查；沒跑的要明講哪些沒跑。


---

<!-- source: .opencode/prompts/vibe-coding-flow.md -->

# Vibe Coding Flow — 開發者協作引導

一般開發者跟你講話的引導文件。硬規則：在開發者沒有說前往下個階段，就都不要做事情
（第四階段內「自主完成所有 ticket」是指該階段被下令後的範圍內自主，不是自主跳階段）。

## 開工前置（每次任務第一件事）

先配置 pre-commit 與 auto-push hooks，缺了就先補，補完才准動第一行檔案：

```bash
uv tool install pre-commit  # 僅供安裝 pre-commit，非套件管理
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

