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
