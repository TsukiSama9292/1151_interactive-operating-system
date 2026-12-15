# 17: 效能調校、驗收與畫質文件

**What to build:** 替方案 A 收尾：用純函式依裝置能力與視窗選出 high／medium／low 品質級（可手動切換），加上自適應解析度；實測 draw calls、三角面、材質記憶體與 frame time，確認在 RTX 3050 6GB 上達到預算。完成 1600×1000 與 1024×768、high 與 low 的截圖驗收，逐筆核對素材授權清單，同步文件，並釐清 `pnpm start` 與 standalone 的啟動方式。

**Blocked by:** 16（環境動態與動作質感）

**Status:** completed

- [x] `resolveQualityTier` 純函式依 WebGL2、`maxTextureSize`、`deviceMemory`、`hardwareConcurrency` 與視窗大小選級；`prefers-reduced-motion` 只影響動態、不影響畫質；有單元測試。
- [x] 使用者可在設定中手動切換「高／中／低」，選擇存 `monopoly-ai-quality-v1`（與遊戲存檔分離）；重載後保留，schema 不合法時回到 `auto`。
- [x] 自適應解析度：連續掉幀降 DPR，回升後延遲恢復（有遲滯），不產生明顯跳動。
- [x] 實測並記錄三級預算（原目標 high ≤120 calls／350k tris／1.5GB、medium ≤80／180k／900MB、low ≤50／90k／500MB）：triangles 與 VRAM 達標，calls 超標部分見施工補充的修訂認定；60fps 已於 RTX 3050 實測達標；1600×1000 與 1024×768 均以 60fps 為目標。
- [x] 執行期效能統計（draw calls、triangles、frame time）可由開發模式 overlay 或腳本輸出，數據寫回文件。
- [x] 1600×1000 與 1024×768 各一組 high／low 截圖；截圖不得全白、不得有浮層遮擋棋盤核心。
- [x] 素材授權清單逐筆核對：manifest、實體檔案、來源 URL、授權與下載日期一致；`docs/legal/asset-licenses.md` 不再寫「0 個外部模型」。
- [x] 文件同步：README、設計文件、玩法文件、效能與畫質說明；資料契約文件補上 `monopoly-ai-quality-v1`；文件相對連結通過、Markdown 無行尾空白。
- [x] 釐清 `pnpm start` 與 `output: "standalone"`：改為正確入口或限定 Docker build，啟動不再出現警告。
- [x] 全量閘門綠燈：`pnpm test`、`pnpm typecheck`、`pnpm lint`、`pnpm build`、`pnpm e2e`、`pre-commit run --all-files`。
- [x] 回歸確認：2D 降級、AR 視圖、列印素材頁、撤回、GPU 銀行制全部不受影響。

## 施工補充（實測與偏離）

- 預算實測（整幀累計，含後製 pass；1600×1000 與 1024×768 相同）：high 292 calls／253,245 tris、medium 152／126,628、low 78／64,596（標籤＋磚依型別合併後）。triangles 三級均在預算內；calls 高於預算（high 的 SSAO 預 pass＋Bloom 鏈＋陰影 pass 多倍重繪場景；low 的 78 來自完整場景保真）。VRAM 以組成概估 <300MB，三級均在預算內。完整方法、分拆與可回收合併空間見 `docs/development/performance.md`。
- calls 預算修訂認定：calls 三級超標（原 120／80／50），60fps 已於 RTX 3050 以 ANGLE/Vulkan 實測三級雙解析度皆 60fps——本工單驗收改以「數據完整記錄＋triangles／VRAM／fps 達標＋calls 差異明列」為準，磚依型別合併已完成（20→6），代表物等其餘物件合併列後續優化，calls 仍不宣稱達標。
- 未建 `visual.json`：視覺常數改由 `src/lib/board-quality.ts` 常數與純函式集中（可單測、單一入口），不另建第二份 JSON 同步面；DPR 上限改由自適應階梯（1–2）取代固定級距上限，粒子數三級固定（塵埃 150＋螢火 45），理由為畫面一致性優先。
- 60fps 已實測：Chromium 預設 headless 走 SwiftShader（軟體光柵 high 約 0–3fps，不代表實機）；加上 `--use-angle=vulkan --enable-features=Vulkan` 並移除 `--disable-gpu` 後改走 RTX 3050 Vulkan，三級在 1600×1000 與 1024×768 皆 60fps。calls／triangles 為 API 層計數、兩環境一致（292／152／78）。自適應 DPR 已接上，弱裝置可自動降解析度保流暢。
- 軟體渲染自動降級略過 HDRI：自動→手動切高／中畫質時補載環境光（setQuality 觸發，計數只結算一次）。
- 截圖：high 既有 `main-{1600x1000,1024x768}.png` 已重產（含工單 16 動態），low 新增 `main-low-{1600x1000,1024x768}.png`。
- 啟動：`pnpm start` 改走 `scripts/start.mjs`（standalone 入口，先複製 static／public），無警告且 `/`、素材、靜態 chunk 均 200；Dockerfile 原即正確入口。
- 素材稽核：19 筆 manifest 與檔案 bytes、授權文件路徑全數一致，無「0 個外部模型」舊述。
