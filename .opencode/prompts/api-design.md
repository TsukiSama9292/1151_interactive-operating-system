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
