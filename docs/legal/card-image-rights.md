# 卡牌圖片權利與來源

本專案的卡牌圖片與 3D CC0 素材分開管理：機器可讀清單是
`src/data/card-assets.json`，查詢集中在 `src/lib/card-assets.ts`，
卡面只在 `imageId` 有登記時載入圖片；缺圖或載入失敗時，面板改以真實文字
（徽章／標題／固定效果／解釋）與「套用效果」按鈕完成流程。

## 目前狀態

- 21 張迷因卡（10 機會、11 命運）使用使用者提供的 `finish.zip` 卡面模板，
  文字（繁中標題、左上角「機」／「命」徽章、固定效果與解釋）以
  `scripts/bake_meme_cards.py` 烘焙成 WebP 後進版控：
  `kind: "meme"`、`rights: "classroom-use"`，單張 ≤300KB、長邊 ≤1200px、
  總量 ≤12MB。
- 每筆登記 `credit`（使用者提供 finish.zip 卡面模板（課堂使用））與
  `sourceNote`（使用者提供 finish.zip #NN）。這些卡面沒有可查證的原始
  URL，**不捏造** `sourceUrl` 或發布日期；契約允許以 `sourceNote` 代替 URL。
- 卡面中的迷因圖屬網路流傳改圖與梗圖，解釋文字會先翻譯再澄清事實脈絡，
  不把改圖或諷刺語錄寫成真實新聞或已證實發言。

## 課堂使用規則

- 僅供本專案課堂教學展示，不宣稱可商業再利用或公開散布授權。
- 每張圖登記：`id`、`cardId`、`path`、`kind: "meme"`、`title`、`credit`、
  `sourceNote`、`rights: "classroom-use"`、`alt`、`bytes`。
- 不放入露骨性細節、家人攻擊、未成年不當內容，也不把未定案指控寫成事實。
- 卡面文字的真實來源是 `src/data/cards.json`；圖片上的文字必須由烘焙腳本
  從同一份資料產生，改文案時重跑腳本並逐張檢視。

## 替換與下架

1. 收到權利人通知或發現授權疑慮時，立即替換該張卡圖（或改用原創圖），
   並同步更新 `card-assets.json` 與本文件。
2. 替換時刪除舊 WebP 與登記條目，必要時讓面板走純文字 fallback；
   遊戲流程（抽卡→套用固定效果→結算）不受圖片存在與否影響。
3. 替換後執行 `pnpm test`，卡牌圖片契約測試會檢查檔案、bytes、尺寸與欄位。

## 相關文件

- 3D 模型、HDRI 與貼圖：`docs/legal/asset-licenses.md`
- 卡牌資料與效果：`src/data/cards.json`
- 卡牌圖片清單：`src/data/card-assets.json`
