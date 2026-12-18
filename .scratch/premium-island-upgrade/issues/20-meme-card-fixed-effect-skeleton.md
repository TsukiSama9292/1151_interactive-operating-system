# 20: 21 張迷因卡與固定效果流程骨架

**What to build:** 把機會／命運卡從「二到三選項＋加權結果＋共享風險／合作危機」整批換成 21 張固定效果迷因卡，並一次打通可玩流程：新卡資料與烘焙圖片就定位，踩到機會／命運格抽一張未出過的卡，看到徽章、標題、固定效果與解釋，按唯一按鈕「套用效果」直接結算換手（破產立即結束）。同一步刪除 `crises.json`、危機與風險機制、舊存檔形狀，讓遊戲在沒有危機的狀態機下完整可玩；卡面圖片的精美呈現與無障礙打磨由 21 接手。

**Blocked by:** 無（可立即開始；但施工前須先由開發者確認 spec「Complete Asset Library §B」的 21 張卡標題、deck 分配、固定效果與解釋草案，確認後才烘焙與寫入資料）

**Status:** ready-for-agent

- [ ] 施工前確認通過後，`cards.json` 為 21 筆：`card-meme-01`～`21` 與 finish.zip 的 `01.png`～`21.png` 一一對應，10 張 `chance`＋11 張 `fate`，全部 `status: "active"`、無備用卡、無 `options`／`outcomes`／`risk`／`reveal`／`factLevels` 欄位。
- [ ] 每張卡只允許 `{ "gpu": integer }` 效果，值落在 `config.cardGpuMin`～`cardGpuMax`（−3～+3）；`title`、`explanation`（1–2 句繁中、先翻迷因再講素養）、`topic`、`imageId` 齊全。
- [ ] 可重現的烘焙腳本只讀本機 `finish.zip` 模板與 `cards.json`（Python＋Noto Sans CJK TC），輸出 21 張 WebP：長邊 ≤1200px、單張 ≤300KB、總量 ≤12MB，不進首屏；原始 zip 不進版控並加入忽略清單。
- [ ] `card-assets.json` 改為 21 筆：`kind: "meme"`、`rights: "classroom-use"`、`credit` 註明使用者提供 finish.zip 卡面模板（課堂使用）、`sourceNote` 寫明來源編號；沒有可查證 URL 時絕不捏造網址，契約允許以 `sourceNote` 取代 `sourceUrl`。
- [ ] 核心流程：踩機會／命運格從對應牌堆抽未出過的卡（用完重置）進入 `CARD`；按「套用效果」後正值由銀行撥付（不足只撥剩餘）、負值繳回銀行（最多扣到 0），任一玩家歸零立即 `GAME_OVER`，否則直接 `SETTLE` 並換手。
- [ ] 共享風險與合作危機全部移除：`sharedRisk`、`CRISIS` phase、`crises.json`、`deckState.crisis`、`pending.kind: "crisis"`、`stats.choices`、`stats.crises` 及風險／危機 config 欄位不再存在；`CARD` 中擲骰、`QUIZ` 中抽卡等非法轉移仍丟例外。
- [ ] 移除 `CrisisPanel` 與 `RiskMeter`，遊戲結束面板不再引用危機；卡片面板先以真實文字（「機」／「命」徽章、標題、固定效果、解釋）＋單一「套用效果」按鈕維持可玩，圖片可用時直接顯示。
- [ ] 存檔與撤回快照升為 v4；v1／v2／v3 與含 `options`／危機欄位的舊存檔一律丟棄並清除撤回快照；畫質偏好 key 不變；重新整理回到同一張待套用卡片。
- [ ] 牌堆只有 `chance`／`fate` 兩副；同局同卡不重複；套用紀錄寫入事件紀錄與 banner，不寫入已刪除的統計欄位。
- [ ] 資料契約測試更新：21 卡數量與 deck 分配、效果值域、無選項／風險欄位、圖片引用、credit／rights／`sourceNote`、WebP 預算；並斷言危機資料檔與風險欄位不存在。
- [ ] 核心與存檔測試覆蓋：兩副牌抽取與不重複、固定效果正負結算、銀行截斷、破產優先、`CARD` 直接結算換手、v4 存讀與拒絕舊形狀。
- [ ] `pnpm test`、`pnpm typecheck`、`pnpm lint` 全綠。
