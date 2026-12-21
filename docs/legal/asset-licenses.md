# 素材授權清單

本專案的格磚、代表物、骰子與部分島嶼幾何以程式即時產生；3D 主場景另外使用
CC0 的 GLTF 模型、HDRI 與貼圖，全部放在 `public/assets/` 並進版控，離線可跑。
機器可讀的註冊表是 `src/data/assets.json`（id、kind、path、作者、授權、來源、
下載日期、bytes、用途）；程式一律以 id 取素材，契約測試會檢查 manifest 與檔案一致。
本表逐筆對應 manifest；新增或替換素材時兩邊必須同步。
例外是「範例人物」四支 GLB（見文末）：隨 repo 版控供課堂造型展示，但不是 CC0 素材、不列入 manifest。

## 3D 模型（Quaternius，CC0-1.0）

Quaternius 的模型取自官方 pack，經 `trebeljahr/quaternius-showcase` 的
self-contained GLB 鏡像下載；下表「來源 URL」是實際下載的 raw 檔案。
原始 pack 頁面：`https://quaternius.com/`。

| 用途 | 作者 | 授權 | repo 檔案 | 來源 URL | 下載日期 |
|---|---|---|---|---|---|
| 地標：資料中心主體（科幻艙體，Draco 壓縮） | Quaternius | CC0-1.0 | `public/assets/models/datacenter-hall.glb` | https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/ultimate_space_pack/Building_L-transformed.glb | 2026-12-14 |
| 地標：資料中心屋頂天線 | Quaternius | CC0-1.0 | `public/assets/models/datacenter-antenna.glb` | https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/ultimate_space_pack/Roof_Antenna-transformed.glb | 2026-12-14 |
| 地標：資料中心冷卻機組 | Quaternius | CC0-1.0 | `public/assets/models/datacenter-cooling.glb` | https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/cyberpunk_pack/AC_Stacked.glb | 2026-12-14 |
| 地標：綠能太陽能陣列（Draco 壓縮） | Quaternius | CC0-1.0 | `public/assets/models/solar-array.glb` | https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/ultimate_space_pack/SolarPanel_Structure-transformed.glb | 2026-12-14 |
| 地標：綠能風力機組 | Quaternius | CC0-1.0 | `public/assets/models/wind-turbine.glb` | https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/real_time_strategy_pack/Windmill_SecondAge.glb | 2026-12-14 |
| 地標：圖書館主體（古典灰白建築） | Quaternius | CC0-1.0 | `public/assets/models/library.glb` | https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/buildings_pack_2/Building4.glb | 2026-12-14 |
| 外環植被：闊葉樹（InstancedMesh） | Quaternius | CC0-1.0 | `public/assets/models/tree-broadleaf.glb` | https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/nature_pack/CommonTree_3.glb | 2026-12-14 |
| 外環植被：棕櫚樹（InstancedMesh） | Quaternius | CC0-1.0 | `public/assets/models/tree-palm.glb` | https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/nature_pack/PalmTree_2.glb | 2026-12-14 |
| 外環植被：灌木（InstancedMesh） | Quaternius | CC0-1.0 | `public/assets/models/bush.glb` | https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/nature_pack/Bush_1.glb | 2026-12-14 |
| 外環岩石：大顆岩塊（InstancedMesh） | Quaternius | CC0-1.0 | `public/assets/models/rock-a.glb` | https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/nature_pack/Rock_2.glb | 2026-12-14 |
| 外環岩石：小顆岩塊（InstancedMesh） | Quaternius | CC0-1.0 | `public/assets/models/rock-b.glb` | https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/nature_pack/Rock_5.glb | 2026-12-14 |
| 南岸碼頭 | Quaternius | CC0-1.0 | `public/assets/models/dock.glb` | https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/cute_fish_pack/Dock_Long.glb | 2026-12-14 |
| 碼頭小船 | Quaternius | CC0-1.0 | `public/assets/models/boat.glb` | https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/cute_fish_pack/Boat.glb | 2026-12-14 |
| 浮島岩座（InstancedMesh） | Quaternius | CC0-1.0 | `public/assets/models/floating-rock.glb` | https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/platformer_game_pack/RockPlatforms_1.glb | 2026-12-14 |
| 遠景山脈剪影（InstancedMesh） | Quaternius | CC0-1.0 | `public/assets/models/mountains.glb` | https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/real_time_strategy_pack/Mountain_Group_2.glb | 2026-12-14 |

包名對照：`ultimate_space_pack`（Ultimate Space Kit）、`cyberpunk_pack`
（Cyberpunk Game Kit）、`real_time_strategy_pack`（Ultimate Fantasy RTS）、
`buildings_pack_2`（Ultimate Textured Buildings 系列）、`nature_pack`
（Stylized Nature MegaKit）、`cute_fish_pack`（Cute Fish Pack）、
`platformer_game_pack`（Ultimate Platformer）。

## HDRI 與貼圖（Poly Haven，CC0-1.0）

Poly Haven 的素材以 CC0 釋出；HDRI 由工單 15 載入為 `scene.environment`，
沙地貼圖用於島嶼地面。

| 用途 | 作者 | 授權 | repo 檔案 | 來源 URL | 下載日期 |
|---|---|---|---|---|---|
| 清晨 IBL 環境光（工單 15 載入為 scene.environment） | Dario Barresi | CC0-1.0 | `public/assets/env/aarfontein-sunrise-1k.hdr` | https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/aarfontein_sunrise_1k.hdr | 2026-12-14 |
| 島嶼沙地：漫反射貼圖 | Rob Tuytel | CC0-1.0 | `public/assets/textures/sand-diffuse-1k.jpg` | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/sand_01/sand_01_diff_1k.jpg | 2026-12-14 |
| 島嶼沙地：法線貼圖 | Rob Tuytel | CC0-1.0 | `public/assets/textures/sand-normal-1k.jpg` | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/sand_01/sand_01_nor_gl_1k.jpg | 2026-12-14 |
| 島嶼沙地：粗糙度貼圖 | Rob Tuytel | CC0-1.0 | `public/assets/textures/sand-roughness-1k.jpg` | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/sand_01/sand_01_rough_1k.jpg | 2026-12-14 |

素材頁：`https://polyhaven.com/a/aarfontein_sunrise`、
`https://polyhaven.com/a/sand_01`。

## 執行期解碼器

Draco 模型需要解碼器；檔案複製自 three.js 範例（Draco 專案，Apache-2.0），
跟著 repo 進版控，避免執行期依賴 CDN。

| 用途 | 作者 | 授權 | repo 檔案 | 來源 URL | 下載日期 |
|---|---|---|---|---|---|
| GLTF Draco 解碼器（wasm＋JS fallback） | Google Draco team／three.js authors | Apache-2.0 | `public/assets/vendor/draco/`（`draco_decoder.wasm`、`draco_wasm_wrapper.js`、`draco_decoder.js`） | https://github.com/mrdoob/three.js/tree/dev/examples/jsm/libs/draco | 2026-12-14 |

## 專案原創與其他

2D 素材是自產：ArUco 位元圖樣存在 `src/data/aruco-markers.json`（`DICT_4X4_50`
的 0–3、10–13 號），棋盤列印檔與代表物展開圖由 `scripts/gen_board_assets.py`
輸出 SVG／PDF，`/print` 頁再由 React 以同一份 JSON 畫成 SVG 方塊展開圖。
瀏覽器 Canvas 只在執行期畫 Three.js 的文字標籤與骰面點數，不產生可散布的素材檔。

| 素材 | 來源／作者 | 授權 | 檔案 | 下載日期 |
|---|---|---|---|---|
| 3D 棋盤、代表物、骰子、程序化替代地標 | 本專案程序化幾何 | 專案原創 | `src/lib/board-scene.ts`、`src/lib/ar-scene.ts`、`src/components/Board3D.tsx` | 不適用 |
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
並在本表與 `src/data/assets.json` 補上名稱、作者、授權、URL 與下載日期；不得只連到外部網站。
每個使用的模型都要有來源、授權與日期。

## 範例人物（玩家代表物造型，非開源素材）

玩家 1–4 的 3D 代表物使用 `AR_quartet.zip` 提供的四支 GLB（黃仁勳、Elon Musk、
Sam Altman、Dario Amodei 造型），規格在 `src/data/ar-characters.json`，檔案隨 repo
存在於 `public/assets/models/ar-characters/`。這些模型只作為**造型範例**供課堂展示：

- 不宣稱 MIT、CC0 或任何開源授權，不得在文件中寫成開源素材；
- 刻意不列入 `src/data/assets.json`（該 manifest 只收 CC0）；
- 缺檔時沿用程序化探險員，不影響遊戲；
- 若出現權利疑慮或需公開散布成品，應以自製模型替換並同步更新本表與規格資料。

| 檔案 | 對應玩家 | 來源 | 授權註記 | bytes | 納入版控 |
|---|---|---|---|---|---|
| `jensen_huang.glb` | 玩家 1 | 使用者提供 `AR_quartet.zip` | 範例人物，非開源宣告 | 454456 | 2026-12-19 |
| `elon_musk.glb` | 玩家 2 | 使用者提供 `AR_quartet.zip` | 範例人物，非開源宣告 | 383844 | 2026-12-19 |
| `sam_altman.glb` | 玩家 3 | 使用者提供 `AR_quartet.zip` | 範例人物，非開源宣告 | 472220 | 2026-12-19 |
| `dario_amodei.glb` | 玩家 4 | 使用者提供 `AR_quartet.zip` | 範例人物，非開源宣告 | 804572 | 2026-12-19 |

## 格位插畫（專案原創）

棋盤 20 格的原創插畫由使用者提供的 `地圖.zip` 轉檔產生（`scripts/convert_tile_art.py`），
登記在 `src/data/tile-art.json`（`kind: "tile-art"`、`rights: "original"`），
runtime WebP 與列印 JPEG 隨 repo 存在，供 3D 格頂與列印稿共用；
不屬於 CC0 的 3D manifest。每筆登記原檔名（`sourceNote`）、格名 `alt` 與檔案大小，
契約測試核對 20 格覆蓋、檔案存在與預算。原始 `地圖.zip` 不進版控（`.gitignore`）。

另有使用者提供的整張棋盤地圖 `board-map.jpg`（原圖不進版控），由
`scripts/convert_board_map.py` 轉成 2D 整圖背景（WebP）、列印整圖（JPEG）與
20 格小地圖縮圖，登記在 `src/data/board-map.json`；同為專案原創素材，
不列入 CC0 manifest。

## 卡牌圖片（課堂使用）

卡牌圖片不屬於 CC0 的 3D manifest，另見 `src/data/card-assets.json` 與
`docs/legal/card-image-rights.md`。目前 21 張迷因卡（10 機會、11 命運）使用
使用者提供的 `finish.zip` 卡面模板烘焙的 WebP（`kind: "meme"`、
`rights: "classroom-use"`），由 `scripts/bake_meme_cards.py` 從模板與
`src/data/cards.json` 產生，單張 ≤300KB、長邊 ≤1200px、總量 ≤12MB；
每筆以 `sourceNote` 標明 finish.zip 編號，不捏造來源 URL。僅供課堂教學，
收到權利通知時立即替換或移除。原始 `finish.zip` 不進版控（`.gitignore`）。
