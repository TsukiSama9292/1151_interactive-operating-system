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
