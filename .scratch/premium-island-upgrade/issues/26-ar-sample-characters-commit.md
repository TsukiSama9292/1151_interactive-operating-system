# 26: 範例人物納入版控與文件更名

**What to build:** 四位玩家代表物（黃仁勳、Elon Musk、Sam Altman、Dario Amodei 造型 GLB）從本機忽略素材改為隨 repo 存在，並在資料登記、授權清單、README 與程式註解中統一稱為「範例人物」：不宣稱 MIT 或任何開源授權、不列入只收 CC0 的 3D 素材清單。遊戲行為（載入取代程序化探險員、缺檔 fallback）不變。

**Blocked by:** 無（可立即開始，與 20、22 平行）

**Status:** ready-for-agent

- [ ] 四個 GLB（玩家 1–4 對應黃仁勳、Elon Musk、Sam Altman、Dario Amodei）隨 repo 存在，`git status` 能追蹤它們；對應的忽略規則已移除。
- [ ] `ar-characters.json` 四筆登記不變（playerIndex 0–3、路徑、fit），執行期 URL 取得方式不變；四筆仍刻意不列入 CC0 `assets.json`。
- [ ] 所有文件與關鍵註解改稱「範例人物」，並寫明來源為使用者提供的 `AR_quartet.zip`、僅為造型範例、非授權或開源宣告；全倉搜尋不得殘留把這四個模型稱為 MIT／開源／CC0 的敘述。
- [ ] 授權清單新增範例人物一節（來源、對應玩家、權利註記與撤換條件）；README 的代表物說明同步改寫，不再寫「不進版控」。
- [ ] 測試改為斷言四個 GLB 存在且被版控追蹤、登記完整、且不在 CC0 清單內；缺檔時程序化探險員 fallback 的既有行為有測試或截圖佐證。
- [ ] 3D 棋盤截圖確認四位範例人物可分辨、頭頂圓形玩家編號徽章可讀、底座顏色與號碼與實體方塊一致。
- [ ] `pnpm test`、`pnpm typecheck`、`pnpm lint` 全綠。
