# 02 — 核心狀態機：GPU 小額經濟、監獄／暫停／再擲、存檔 v2

- Status: completed
- Feature: `gpu-20-tile-board`
- 對應 User Stories: 1、2、3、4、5、6、7、8、12

## 範圍

- 改 `src/lib/types.ts` 與 `src/lib/core.ts`：
  - `Tile` 改為 `index`、`type`（`start`／`chance`／`fate`／`jail`／`quiz`／`event`）、`name`，題目格加 `level`，事件格加 `effect` 與 `knowledge`；移除 `price`／`toll`。
  - `PHASE` 移除 `STATION`；函式圖維持 `WAIT_ROLL → MOVING → TRIGGER_TILE → SETTLE → 換手`，破產直達 `GAME_OVER`。
  - `createGame`：驗證人數在 `playersMin`～`playersMax`（2–4），每人 `gpu: config.initialGPU`（3）、`position: 0`（GO 在右下，index 0）、`skipTurns: 0`；移除 `stations`、`lastQuizCorrect`、`hintUsed`；起始玩家由 `rngSeed` 決定；玩家 1–4 依序對應四位角色的預設名稱由 UI 傳入，core 不硬編名稱。
  - `movePlayer`：移除「經過／停留起點 +GPU」；只前進並進 `TRIGGER`。
  - 題目抽取：依題目格的 `level` 只從該 level 且未用過的題目抽；該 level 抽完才重置該 level 的已用紀錄；`usedQuestions` 沿用 id 清單（重置時只移除該 level 的 id）。
  - 答題結算：答對 `+questionReward[level]`（1／2／3）、答錯 `-wrongPenalty`（1），GPU 以 0 為下限；每筆作答寫入 `stats.attempts`（`questionId`、`given`、`correct`），`correct`／`wrong`／`topics`／`wrongIds` 由此同步。移除 `useHint`／`makeHint` 與提示減半。
  - 事件格：`gpu` 直接增減（夾 0 下限）、`skipTurns` 設為至少 1（同時只記 1，不疊加）、`goToJail` 把 `position` 移到 board 中 `type: "jail"` 的 index 並設 `skipTurns: 1`，且不觸發監獄格效果（平常停留監獄格無事）。
  - 卡牌結算：移除 `duel`、`drawQuestion`、`allPay`、`speak`、`difficultyUp`、`bonusOnCorrect` 等舊效果分支；只處理 `gpu`、`move`、`skip`、`reroll`：
    - `move` 只改 `position`（環繞取模），不觸發目的格、不連鎖抽卡、無 GO 獎勵；
    - `reroll` 在本回合尚未用過時，結算後回到同一玩家的 `WAIT_ROLL` 且新骰可正常觸發；本回合已用過則視為無效果並換手（以 `state.rerolledThisTurn` 旗標控制，在擲骰與結算時重置）；
    - 牌堆抽完才洗回該副牌，兩副獨立。
  - 破產：每次 GPU 變動後立即檢查，`gpu <= 0`（夾在 0）即進 `GAME_OVER`；答題、事件、卡牌三條路徑都要檢查。
  - `rankPlayers`：依序比 GPU、答對題數（`stats.correct`），再同比並列（`winnerIds` 多名）；移除算力站總值比較。
- 新增 `passSkippedTurn(state)`：`WAIT_ROLL` 且當前玩家 `skipTurns > 0` 時遞減後換手，連續被暫停者逐一由 UI 呼叫消化；`canRoll` 在此狀態回 false。UI 只呼叫不改狀態（工單 03）。
- 改 `src/lib/flow.ts`：非目前玩家／同格忽略、CV 落點必須等於骰子預期落點、非法階段丟例外的行為不變；移除「多領過起點獎勵」相關註解與邏輯描述（GO 已無獎勵）。
- 改 `src/lib/storage.ts`：key 改 `monopoly-ai-save-v2`，schema 驗證新欄位（玩家 `gpu`／`position`／`skipTurns`／`stats.attempts`、`deckState`、`rngSeed`／`rngIndex`、`usedQuestions`、`rerolledThisTurn`、`boardSize`）；版本或欄位不符回 null，不存個資。

## 驗收條件

- 固定 `rngSeed` 下：2 人與 4 人開局、骰子序列、抽題、抽牌、起始玩家皆可重現。
- 答對三級各 +1／+2／+3、答錯 −1、事件 +2／+2／+3／−2、卡牌 ±1～3，GPU 不低於 0。
- 任一效果使 GPU 歸零時 phase 立即 `GAME_OVER`，且 `winnerIds` 符合 GPU → 答對數裁決（含並列）。
- 進監獄移動到監獄 index、跳過下回合一次；停留監獄格無處罰；暫停不疊加。
- 移動卡後停在新格不觸發；再擲一次用過後第二次無效。
- 非法轉移（結算中擲骰、非 `MOVING` 套用落點）丟例外；`src/lib/core.ts` 不 import React／DOM／WebGL／相機。
- `pnpm test` 核心、flow、storage 相關測試全綠。

## 測試決策

- 先紅後綠：以 spec 第 5 節流程圖逐條寫轉移測試（合法／非法、破產三路徑、同分裁決三段、暫停消化、入監、再擲上限、移動不觸發、抽題不重複與 level 重置、牌堆重置）。
- 經過 GO（環繞）斷言 GPU 不變，防舊 `passStartGPU` 殘留。
- 存檔：v1 key 與欄位缺失時 `load` 回 null；v2 完整狀態可還原續玩。

## 阻塞關係

- 阻塞：01。
- 被阻塞：03（UI）、05（AR 整合）。
