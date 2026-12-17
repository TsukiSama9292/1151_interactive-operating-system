# 19: 全流程 E2E、視覺／效能驗收與文件同步

**What to build:** 把整包改版收尾成可交付狀態：E2E 跑完整一局（至少一次卡片抉擇、一次加碼、一次危機），AR 以虛擬攝影機驗證疊合，2D 降級與列印頁也有覆蓋；兩種解析度、high／low 與 AR 截圖人工驗收；RTX 3050 實測效能並記錄；遊戲規則、hard rules、素材授權、卡牌圖片權利與開發文件全部同步。

**Blocked by:** 01–18 全部完成

**Status:** ready-for-agent

- [ ] E2E 完整一局包含至少一次卡片二選一、一次答題加碼、一次合作危機，並正確結算勝負。
- [ ] AR 以虛擬 ArUco 攝影機（`origin.y4m`）驗證投影、四角可見與全息位置。
- [ ] 2D 降級、無攝影機手動選格與列印頁都有 E2E 或等價自動驗證。
- [ ] 1600×1000／1024×768、high／low、AR 疊合截圖人工檢視：島嶼、13 款格磚、鳥群、材質、HUD 不遮擋、文字可讀。
- [ ] RTX 3050 6GB 在兩種解析度實測 60fps；draw calls、triangles、VRAM、frame time 記錄在開發文件，CI 不硬性比對 frame time。
- [ ] 資料契約測試通過：44 卡（20／20／4）、100 題（50 fill＋50 choice）、6 危機、效果值域、來源、事實層級與圖片引用。
- [ ] 素材契約測試通過：3D 全部 CC0、檔案存在、總量 ≤60MB；卡牌圖片 credit／來源／rights 完整、總量 ≤12MB。
- [ ] 遊戲規則、hard rules、`docs/legal/asset-licenses.md`、`docs/legal/card-image-rights.md` 與開發文件同步新的狀態機、風險、危機、加碼、存檔 v3、LOD 與效能數字。
- [ ] 未授權或來源失效的卡牌圖片已替換或移除，fallback 正常；沒有把 AI 生成圖標成真實照片。
- [ ] `pre-commit run --all-files` 全綠；驗收清單逐項勾選。
- [ ] 分支整理完成，等待開發者最終確認後才歸檔 spec 與 tickets。
