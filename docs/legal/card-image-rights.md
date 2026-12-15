# 卡牌圖片權利與來源

本專案的卡牌圖片與 3D CC0 素材分開管理：機器可讀清單是
`src/data/card-assets.json`，查詢集中在 `src/lib/card-assets.ts`，
卡面只在 `imageId` 有登記時載入圖片；缺圖或載入失敗時顯示原創替代圖。

## 目前狀態

- 44 張卡使用本專案原創 SVG 示意圖（20 機會、20 命運、4 備用），
  `kind: "original"`、`rights: "original"`。
- 每筆登記仍保留 `sourceUrl`、`publishedAt` 與 `credit`，記錄事實依據的報導，
  但**不代表**該媒體授權或背書本專案插畫。
- `credit` 一律寫明「本專案原創示意圖，依〈來源〉繪製」，不捏造攝影者、
  不把插畫標成新聞照。
- 尚未使用公開報導照片、網路迷因圖或 AI 生成圖；若未來加入，必須在
  `card-assets.json` 逐張登記類型、出處、日期、credit、rights 與 alt。

## 為什麼不用真實新聞照

本 repo 目前是公開的。公開散布未授權的報導照片或迷因圖，超出「私人課堂
展示」的合理範圍；因此現階段以原創示意圖替代，並在卡面標示「原創示意圖」。
若 repo 改為私人課堂使用，或取得權利人授權，才可替換為真實照片／迷因圖。

## 課堂使用圖片的規則（未來替換時適用）

- 僅限私人課堂展示，不公開散布、不做商業使用。
- 每張圖登記：`id`、`cardId`、`path`、`kind`（press／meme／screenshot／
  ai-generated／original）、`title`、`credit`、`sourceUrl`、`publishedAt`、
  `downloadedAt`、`rights`（classroom-use／cc0／original）、`alt`、`bytes`、`note`。
- `downloadedAt` 是登記取得日期；原創圖沒有下載行為，填的是產生日期。
- `note` 記錄為何使用這張圖（例如「公開 repo 未取得授權，改用原創示意」），
  供權利稽核；契約測試會檢查欄位非空。
- 單張 ≤300KB、長邊 ≤1200px；全部卡牌圖片總量 ≤12MB。
- AI 生成圖與網路迷因必須在卡面以事實層級徽章標示，不得標成真實新聞照。
- 不放入露骨性細節、家人攻擊、未成年不當內容，也不把未定案指控寫成事實。

## 替換與下架

1. repo 已公開；作品公開發表或收到權利人通知時，立即移除該圖並改用原創替代圖。
2. 移除時同步刪除 `card-assets.json` 條目與 `public/assets/cards/` 檔案，
   必要時把 `card.imageId` 設為 `null`。
3. 卡面會自動顯示型別色＋圖示＋標題的替代圖，並保留 `credit`；遊戲流程不受影響。
4. 替換後執行 `pnpm test`，卡牌圖片契約測試會檢查檔案、bytes、尺寸與欄位。

## 相關文件

- 3D 模型、HDRI 與貼圖：`docs/legal/asset-licenses.md`
- 卡牌資料與效果：`src/data/cards.json`
- 卡牌圖片清單：`src/data/card-assets.json`
