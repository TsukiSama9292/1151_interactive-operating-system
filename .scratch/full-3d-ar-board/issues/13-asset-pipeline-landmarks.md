# 13: 素材管線與島嶼地標

**What to build:** 建立第一條真正的 3D 素材管線：把 CC0 的 GLTF 模型、HDRI 與貼圖放進 repo，附上 manifest 與授權清單，用 `GLTFLoader`＋`LoadingManager` 載入並回報進度；中央三座地標（資料中心、綠能、圖書館）換成可辨識的模型，周邊加入岩石、樹叢、碼頭與浮島。載入失敗時以程序化替代物補位，不白屏。此工單結束時，畫面上第一次出現「不是 primitive 的東西」。

**Blocked by:** 12（全幅舞台與電影式相機）

**Status:** ready-for-agent

- [ ] 建立 `public/assets/models/`、`public/assets/env/`、`public/assets/textures/`；素材全部進版控，斷網仍可載入。
- [ ] 新增 `src/data/assets.json` manifest：id、kind、path、author、license、sourceUrl、downloadedAt、bytes、usage；程式以 id 引用，不硬編路徑。
- [ ] 中央三座地標（資料中心、綠能、圖書館）換成風格化 CC0 模型，輪廓可辨識，比例與棋盤一致。
- [ ] 周邊加入岩石、樹叢、碼頭、浮島與遠景山脈；重複物件使用 `InstancedMesh` 或共用幾何，不逐個 draw call。
- [ ] `GLTFLoader`＋`LoadingManager` 載入，畫面顯示進度百分比與提示；模型失敗時以程序化替代物補位並記錄警告，場景不白屏。
- [ ] 首屏必要傳輸 ≤ 8MB（gzip）、全部素材 ≤ 25MB；manifest 的 bytes 加總與實際檔案一致。
- [ ] `docs/legal/asset-licenses.md` 逐筆登記來源、作者、授權、URL、下載日期，與 repo 檔案一致。
- [ ] Dockerfile 補 `COPY --from=build /app/public ./public`；`pnpm build` 後的 standalone 容器能載入素材。
- [ ] 新增 `assets-contract.test.ts`：manifest 與檔案一致、id 唯一、授權欄位完整、大小在預算內；測試不載入 Three.js。
- [ ] 1600×1000 截圖可清楚辨識三座地標；載入失敗的 fallback 路徑有測試或手動驗證紀錄。
