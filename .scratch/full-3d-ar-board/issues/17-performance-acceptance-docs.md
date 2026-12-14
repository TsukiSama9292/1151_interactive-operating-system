# 17: 效能調校、驗收與文件

**What to build:** 替方案 A 收尾：用純函式依裝置能力與視窗選出 high／medium／low 品質級（可手動切換），加上自適應解析度；實測 draw calls、三角面、材質記憶體與 frame time，確認在 RTX 3050 6GB 上達到預算。完成 1600×1000 與 1024×768、high 與 low 的截圖驗收，逐筆核對素材授權清單，同步文件，並釐清 `pnpm start` 與 standalone 的啟動方式。

**Blocked by:** 16（環境動態與動作質感）

**Status:** ready-for-agent

- [ ] `resolveQualityTier` 純函式依 WebGL2、`maxTextureSize`、`deviceMemory`、`hardwareConcurrency` 與視窗大小選級；`prefers-reduced-motion` 只影響動態、不影響畫質；有單元測試。
- [ ] 使用者可在設定中手動切換「高／中／低」，選擇存 `monopoly-ai-quality-v1`（與遊戲存檔分離）；重載後保留，schema 不合法時回到 `auto`。
- [ ] 自適應解析度：連續掉幀降 DPR，回升後延遲恢復（有遲滯），不產生明顯跳動。
- [ ] 實測並記錄三級預算：high draw calls ≤ 120、triangles ≤ 350k、VRAM < 1.5GB；medium ≤ 80／180k／900MB；low ≤ 50／90k／500MB；1600×1000 與 1024×768 均以 60fps 為目標。
- [ ] 執行期效能統計（draw calls、triangles、frame time）可由開發模式 overlay 或腳本輸出，數據寫回文件。
- [ ] 1600×1000 與 1024×768 各一組 high／low 截圖；截圖不得全白、不得有浮層遮擋棋盤核心。
- [ ] 素材授權清單逐筆核對：manifest、實體檔案、來源 URL、授權與下載日期一致；`docs/legal/asset-licenses.md` 不再寫「0 個外部模型」。
- [ ] 文件同步：README、設計文件、玩法文件、效能與畫質說明；資料契約文件補上 `monopoly-ai-quality-v1`；文件相對連結通過、Markdown 無行尾空白。
- [ ] 釐清 `pnpm start` 與 `output: "standalone"`：改為正確入口或限定 Docker build，啟動不再出現警告。
- [ ] 全量閘門綠燈：`pnpm test`、`pnpm typecheck`、`pnpm lint`、`pnpm build`、`pnpm e2e`、`pre-commit run --all-files`。
- [ ] 回歸確認：2D 降級、AR 視圖、列印素材頁、撤回、GPU 銀行制全部不受影響。
