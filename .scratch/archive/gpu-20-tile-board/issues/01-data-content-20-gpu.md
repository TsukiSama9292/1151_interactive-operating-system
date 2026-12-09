# 01 — 資料契約與內容：20 格棋盤、30 題、16 卡

- Status: completed
- Feature: `gpu-20-tile-board`
- 對應 User Stories: 2、3、4、12

## 範圍

- 改寫 `src/data/board.json` 為 6×6 外圈 20 格（`size: 6`），index 0 在右下 GO，index 增加為螢幕順時針：
  - 角落：0 `start`（GO，不給獎勵）、5 `chance`（機會）、10 `jail`（監獄）、15 `fate`（命運）。
  - 題目格 10 格（`type: "quiz"`，帶 `level`）：基礎 1、6、13；進階 3、8、12、18；挑戰 9、16、19。
  - 事件格 6 格（`type: "event"`，帶 `effect` 與一句 `knowledge`）：2 算力補給 `gpu +2`、7 綠能機房 `gpu +2`、17 模型上線 `gpu +3`（3 好）；4 停机維護 `skipTurns: 1`、11 資料外洩 `gpu -2`、14 違規訓練 `goToJail: true`（3 壞）。
- 改寫 `src/data/config.json` 為 GPU 小額經濟：`initialGPU: 3`、`questionReward {1:1, 2:2, 3:3}`、`wrongPenalty: 1`；移除 `passStartGPU`、算力站價格／過路費／變賣、`charge*`、`hintRewardRatio`、`maxTileTriggerDepth` 等舊欄位。保留 `diceSides: 6`、`playersMin: 2`、`playersMax: 4`。
- 擴充 `src/data/questions.json` 到 30 題，矩陣為每級 10 題、六主題各 5 題（依 spec 第 3 節表）：`ai-basics` 3／1／1、`genai` 2／2／1、`privacy` 2／1／2、`copyright` 1／2／2、`bias` 1／2／2、`sustainability` 1／2／2（基礎／進階／挑戰）。既有 18 題保留穩定 `id` 並改正級別歸屬，新增 12 題補足矩陣；每題必填 `id`、`level`、`topic`、`text`、`answers[]`、`explanation`、`sdg`，答案以填空可正規化比對、無歧義。
- 改寫 `src/data/cards.json` 為機會／命運各 8 張（依 spec 第 4 節表），欄位為 `id`、`deck`、`title`、`meme`、`art`（`engineer`／`designer`／`reporter`／`student`／`robot` 五選一，供工單 03 插圖對應）、`effect`、`knowledge`：
  - 效果只允許 `gpu`（±1～3）、`move`（±2／±3）、`skip: 1`、`reroll: true` 四種鍵；機會偏正向、命運偏風險。
  - 迷因只用原創角色（工程師、設計師、記者、學生＋機器人嚮導「小算」）與文字梗，不用真實人物、照片或網路圖。
- 同步更新資料契約相關測試期望（`src/tests/board.test.tsx`、`docs-contract.test.ts` 等以資料檔為準的部分），舊的算力站／過路費／充電站欄位斷言一律移除。

## 驗收條件

- `board.json` 恰 20 格：4 角落位置正確、題目格 3 基礎／4 進階／3 挑戰、事件格 3 好 3 壞；index 順序與 spec 第 2 節表一致。
- `questions.json` 恰 30 題且通過 level／topic 矩陣；每題 `answers[]` 非空、`explanation` 非空、`id` 唯一。
- `cards.json` 恰 16 張（機會 8、命運 8），效果鍵只含 `gpu`／`move`／`skip`／`reroll`，GPU 值域在 −3～+3。
- `config.json` 不再含 `passStartGPU`、`station*`、`toll*`、`sellRatio`、`charge*`、`hintRewardRatio`；`initialGPU` 為 3。
- 全 repo 資料層不再出現 `station`／`toll`／`charging` 型別（UI／核心的移除在工單 02、03，本工單只保證資料檔與契約測試先行轉綠的範圍）。

## 測試決策

- 先寫資料契約測試（紅燈）：數量、矩陣、欄位、值域、舊欄位不存在。
- 題目新增 12 題逐題人工校對答案與解析，避免錯誤資訊；不以程式自動產生未查證題目。
- 本工單不改核心邏輯；若既有核心測試因資料變更而紅，僅調整測試的資料期望，核心行為調整留在工單 02。

## 阻塞關係

- 阻塞：無。
- 被阻塞：02（核心）、03（UI）、04（列印版面）。
