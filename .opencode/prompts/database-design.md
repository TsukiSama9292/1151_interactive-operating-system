# Game Core Design — 遊戲核心狀態機（HARD rules）

對應企劃書第四節（三）遊戲核心層。核心邏輯集中在
`src/lib/core.ts`（純函式、可測試），不碰 React、DOM、WebGL、攝影機。

## 狀態機（唯一合法的流程）

```
WAIT_ROLL → MOVING → TRIGGER_TILE → SETTLE → next player → WAIT_ROLL
                └─(破產)→ GAME_OVER
```

- `phase` 只能依上圖轉移；非法轉移（例如結算中擲骰）直接丟例外。
- 每次轉移後立刻存檔（client 端 `localStorage`），保證重新整理可續玩。
- 「暫停一回合」「前進 N 格」等卡效果在 `SETTLE` 後排入 `pendingEffects`，
  由下一回合開始前消化，不得在效果中途中斷狀態機。

## GPU 結算（數值來自 config.json，不硬編）

- 初始 1,000；過起點 +200；填空題對 +100／+200／+300（level 1/2/3）、錯 -50。
- 算力站購買 200～400；過路費 50～150；擁有者答對當題過路費加倍、答錯減半。
- 現金不足 → 半價變賣算力站；仍不足 → 破產 → 立即結算。
- 破產結算：最高 GPU 勝；同分比算力站總值 → 比答對題數 → 仍同分並列。

## CV 事件整合

- CV 路徑要求棋子落點等於骰子結果，避免誤判被當成繞一圈多領過起點。
- 手動確認／手動選格可指定任意格，但仍必須走核心函式轉移。

## 題目判定

- 同一局同題不重複（用 `rngSeed` 決定抽題順序，可重現、可測試）。
- 答錯顯示一句 `explanation`，記錄到 `player.stats`（答對數、錯題清單、
  各 topic 表現）。

## 測試邊界

- `src/tests/` 用 Vitest；覆蓋狀態機合法轉移、破產結算、同分裁決、
  題目不重複、卡效果排程、CV 事件一致性。
- `src/lib/core.ts` 不得 import React／DOM／WebGL／camera；違反即測試失敗。
