# 13: 素材管線與島嶼地標

**What to build:** 建立第一條真正的 3D 素材管線：把 CC0 的 GLTF 模型、HDRI 與貼圖放進 repo，附上 manifest 與授權清單，用 `GLTFLoader`＋`LoadingManager` 載入並回報進度；中央三座地標（資料中心、綠能、圖書館）換成可辨識的模型，周邊加入岩石、樹叢、碼頭與浮島。載入失敗時以程序化替代物補位，不白屏。此工單結束時，畫面上第一次出現「不是 primitive 的東西」。

**Blocked by:** 12（全幅舞台與電影式相機）

**Status:** completed

- [x] 建立 `public/assets/models/`、`public/assets/env/`、`public/assets/textures/`；素材全部進版控，斷網仍可載入。
- [x] 新增 `src/data/assets.json` manifest：id、kind、path、author、license、sourceUrl、downloadedAt、bytes、usage；程式以 id 引用，不硬編路徑。
- [x] 中央三座地標（資料中心、綠能、圖書館）換成風格化 CC0 模型，輪廓可辨識，比例與棋盤一致。
- [x] 周邊加入岩石、樹叢、碼頭、浮島與遠景山脈；重複物件使用 `InstancedMesh` 或共用幾何，不逐個 draw call。
- [x] `GLTFLoader`＋`LoadingManager` 載入，畫面顯示進度百分比與提示；模型失敗時以程序化替代物補位並記錄警告，場景不白屏。
- [x] 首屏必要傳輸 ≤ 8MB（gzip）、全部素材 ≤ 25MB；manifest 的 bytes 加總與實際檔案一致。
- [x] `docs/legal/asset-licenses.md` 逐筆登記來源、作者、授權、URL、下載日期，與 repo 檔案一致。
- [x] Dockerfile 補 `COPY --from=build /app/public ./public`；`pnpm build` 後的 standalone 容器能載入素材。
- [x] 新增 `assets-contract.test.ts`：manifest 與檔案一致、id 唯一、授權欄位完整、大小在預算內；測試不載入 Three.js。
- [x] 1600×1000 截圖可清楚辨識三座地標；載入失敗的 fallback 路徑有測試或手動驗證紀錄。

## 施工補充

- 素材共 19 筆（15 model 1 HDRI 3 texture），manifest 原檔大小合計 4,129,368 bytes；首屏（不含 HDRI）gzip 後僅約 1MB，遠低於 8MB。HDRI 已下載登記，實際 IBL 載入留給工單 15。
- 模型取自 Quaternius 官方 pack 的 `trebeljahr/quaternius-showcase` self-contained GLB 鏡像；Draco 解碼器複製 three.js 內附檔案，三者（GLB、HDRI、解碼器）都進版控，執行期不連 CDN。
- 載入策略：場景先用程序化幾何完整可玩，GLTF 非同步替換；同一地標所有部件成功才整組替換，任一失敗保留替代物並 `console.warn`。進度以 18 個實際載入單元回報（6 地標部件＋7 散佈＋2 單件＋3 沙地貼圖）。
- 重複物件（樹、棕櫚、灌木、岩石、浮島岩座、山脈）以 `InstancedMesh` 呈現，每個子網格一次 draw call；地標、碼頭、小船為單件 GLTF。
- 島嶼構圖：水面半徑 60、沙地圓島 5.2、草地 3.58、石廣場 2.12；地標加石質基座，碼頭與小船在南岸，浮島在兩側，山脈在遠景。所有模型依最大邊長正規化，貼地後再套用部件位移。樹木與灌木的散佈半徑維持在棋盤外（闊葉樹 4.28、棕櫚 5.02、灌木 4.02），避免樹冠蓋住格位；小船貼著碼頭左側。
- 建立鏡頭從 `window.load` 之後才開始計時，慢網路載入時不會播到一半或整段錯過；E2E 以 Playwright 假時鐘凍結 2 秒窗口，截圖與載入時間不再造成時序 flake。
- 驗收證據：
  - `docs/development/acceptance/main-1600x1000.png`、`main-1024x768.png`（三座地標與標籤可辨識、無橫向捲動）。
  - `docs/development/acceptance/board-fallback-1600x1000.png`（攔截模型後的替代物與提示）。
  - E2E「3D 素材：全部載入後 data-assets=ready」「3D 素材載入失敗：保留替代模型、顯示提示，仍可擲骰答題」「離線操作」三條在 dev 與 standalone 容器（`E2E_BASE_URL=http://127.0.0.1:48081`）都通過；全量 E2E 26 條在 dev 全綠。
  - `docker build`＋`docker run`：`/`、`/assets/models/library.glb`、`/assets/textures/sand-diffuse-1k.jpg`、`/assets/vendor/draco/draco_decoder.wasm` 皆回 200。
- 陰影：GLTF 只開 `castShadow`，不開 `receiveShadow`；小模型在 2048 陰影圖下接收自體陰影會出現條紋雜訊，燈光與陰影品質調校由工單 15 接手。
- Draco 解碼器 vendor 例外：`public/assets/vendor/draco/` 三檔自 three.js 範例複製進版控（保證離線／容器無 CDN 依賴），屬專案規範的明記例外（見 `.opencode/prompts/gotchas.md`），授權記錄於 `docs/legal/asset-licenses.md`；不列入 `assets.json` 的 19 筆模型／HDRI／貼圖 manifest。
