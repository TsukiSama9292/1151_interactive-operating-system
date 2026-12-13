# 素材授權清單

本專案的 3D 棋盤、格磚、代表物、骰子與中央島地標全部以程式幾何即時產生，
repo 內沒有下載的 3D 模型、HDRI 或外部貼圖，因此沒有額外的 CC0 模型來源需要登記。

2D 素材同樣是自產：ArUco 位元圖樣存在 `src/data/aruco-markers.json`（`DICT_4X4_50`
的 0–3、10–13 號），棋盤列印檔與代表物展開圖由 `scripts/gen_board_assets.py`
輸出 SVG／PDF，`/print` 頁再由 React 以同一份 JSON 畫成 SVG 方塊展開圖。
瀏覽器 Canvas 只在執行期畫 Three.js 的文字標籤與骰面點數，不產生可散布的素材檔。

| 素材 | 來源／作者 | 授權 | 檔案 | 下載日期 |
|---|---|---|---|---|
| 3D 棋盤、代表物、骰子、地標 | 本專案程序化幾何 | 專案原創 | `src/lib/board-scene.ts`、`src/lib/ar-scene.ts`、`src/components/Board3D.tsx` | 不適用 |
| 中央晶片島插圖 | 本專案手繪 SVG | 專案原創 | `src/assets/ai-chip-island.svg`、`src/lib/art.ts` | 不適用 |
| 玩家代表物展開圖、GPU 紙片整版 | 本專案 SVG 產生器 | 專案原創 | `src/lib/printables.ts`、`src/components/PieceNet.tsx`、`src/components/GpuSheet.tsx` | 不適用 |
| 棋盤列印版面、代表物展開圖、ArUco 角標 | 本專案 Python 產生器（位元圖樣讀自 `aruco-markers.json`） | 專案原創；ArUco 位元圖樣衍生自 OpenCV 字典（Apache-2.0） | `src/assets/board-layout.svg`、`board-layout.pdf`、`piece-10.svg`～`piece-13.svg`、`scripts/gen_board_assets.py` | 不適用 |
| ArUco 字典位元圖樣 | OpenCV `DICT_4X4_50` 預定義字典 | Apache-2.0（衍生資料，僅取本專案使用的 8 個 ID） | `src/data/aruco-markers.json` | 不適用 |
| CV demo 合成夾具 | 本專案 Python 產生器（PIL 繪製灰階棋盤） | 專案原創 | `src/assets/fixture-board.png`、`fixture-board.gray`、`src/data/fixture.json` | 不適用 |
| Three.js | three.js authors | MIT | `node_modules/three`（pnpm 安裝） | 不適用 |
| OpenCV.js（含 ArUco 模組） | OpenCV team | Apache-2.0 | `node_modules/@techstark/opencv-js`（pnpm 安裝） | 不適用 |
| 字型 | 系統字型棧（Noto Sans CJK TC／Noto Sans TC／system-ui） | 系統內建，不隨專案散布 | `src/styles/tokens.css` | 不適用 |

> `src/assets/piece-10.svg`～`piece-13.svg` 同時供 CV 虛擬攝影機 demo 當頂面貼圖；
> 玩家實際列印配件以 `/print` 的四張展開圖為準，兩者使用同一組 ArUco ID。

若未來新增 Kenney、Quaternius、KayKit 或 Poly Haven 素材，必須把檔案放進 repo，
並在本表補上名稱、作者、授權、URL 與下載日期；不得只連到外部網站。
每個使用的模型都要有來源、授權與日期；目前 repo 內沒有任何外部模型檔。
