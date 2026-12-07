# State & Permission — 狀態、權限與隱私邊界

本專案無帳號、無後端、無登入。這裡的「permission」指**攝影機權限**與
**資料邊界**，都是 HARD rules。

## 攝影機（getUserMedia）

- 只在使用者**主動點擊「啟動辨識」**時才呼叫 `getUserMedia`，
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
