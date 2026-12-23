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
