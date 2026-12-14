# 14: 棋盤、代表物、骰子 PBR 材質

**What to build:** 把棋盤磚、玩家代表物與骰子從「單色 primitive」升級為有倒角、有厚度、有 PBR 材質的物件：20 格磚有 bevel 與側面 AO，格位文字用 canvas atlas 保持清晰；代表物是圓角方塊＋釉面高光＋編號；骰子是象牙白圓角立方體、點數有凹陷與陰影。所有材質吃 `scene.environment`，四色仍從 CSS token 讀取。

**Blocked by:** 13（素材管線與島嶼地標）

**Status:** completed

- [x] 20 格磚改用倒角幾何（`RoundedBoxGeometry` 或自訂 bevel），有厚度與側面明暗，不再是薄片。
- [x] 格位型別色、圖示與文字仍可辨識；文字以 canvas atlas 合併成少量貼圖，遠近視角都清楚，不模糊。
- [x] 棋盤格磚有 albedo／normal／roughness／AO 貼圖或程序化等效材質，粗糙度與金屬度一致。
- [x] 代表物為圓角方塊＋釉面 `MeshPhysicalMaterial`＋編號 decal；四色從 token 讀取，不寫死色值。
- [x] 代表物有接觸陰影與落地重量感；編號在 2 公尺投影距離可讀。
- [x] 骰子為象牙白圓角立方體，點數有凹陷（normal map 或幾何內凹）與陰影，六面點數正確。
- [x] 所有材質吃 `scene.environment`；`envMapIntensity` 可依品質級調整。
- [x] 幾何、貼圖、材質集中建立與 dispose；切換品質或卸載場景不泄漏。
- [x] 既有 `board-scene` 純函式測試與 AR 疊合不受影響；E2E 走格、答題、撤回維持綠燈。
- [x] 1600×1000 截圖可見倒角高光、格位文字與代表物編號；low tier 下材質仍可辨識。

## 施工補充

- 格磚：20 格共用 `RoundedBoxGeometry`（1×0.3×1、radius 0.07、segments 3），依格位尺寸快取；頂點色模擬側面 AO（頂面 1.0、側面 0.8、底面 0.62），倒角處由法線連續過渡。同型別共用 `MeshStandardMaterial`（roughness 0.62、metalness 0.04）；128² 程序化灰階紋理同時作 `bumpMap` 與 `roughnessMap`，不新增外部貼圖。格磚中心仍在 `board-space` 的 elevation 0.18，頂面提高到 0.33，標籤、光環與代表物 y 同步上移。
- 格位文字：20 格合併成一張 1024×640 canvas atlas（4×5、每格 256×128），單一 material、單一貼圖；每格 plane 只複製幾何並改 UV，圓角白底搭配 token 文字，`anisotropy` 8，`toneMapped: false` 保持與 HUD 一致的對比。
- 代表物：0.42 圓角方塊（radius 0.06）＋`MeshPhysicalMaterial`（roughness 0.22、clearcoat 1、clearcoatRoughness 0.16）＋頂面透明編號 decal；底座下加徑向接觸陰影貼片（0.64），四色與 ink 全部從 `--piece-*` token 讀取。同格偏移改為中心距至少 0.4（2 人 ±0.23、3 人三角、4 人四角），三人以上不再互相遮住編號；`pieceOffsets` 測試同步加上中心距斷言。
- 骰子：0.66 圓角立方體（radius 0.08），象牙白 `--c-paper`；六面 albedo 點數＋以球面法線烘成的 128² normal map 呈現 pip 內凹，材質為 `MeshPhysicalMaterial`（clearcoat 0.5）。六面貼圖順序維持 `[2, 5, 3, 4, 1, 6]`，與 `diceFaceEuler` 的朝向一致。
- 品質級：新增 `src/lib/board-quality.ts` 的 `envIntensityForQuality`（high 1／medium 0.85／low 0.6）與 `setEnvIntensity()`；場景建立與 GLTF 非同步載入當下都套用目前強度。`scene.environment` 由工單 15 的 IBL 設定後立即生效。
- 資源生命週期：幾何、材質、atlas、bump／roughness、接觸陰影、編號與骰子 normal map 全數登記到同一個 `track()` dispose 清單；地標標籤貼圖也補登記，卸載不泄漏。
- 構圖修正：`ring()` 新增 `clearSouth`，南側預設鏡頭前景清出扇區，避免高大樹木的樹冠投影蓋住 GO 與代表物；灌木與岩石保留。
- 驗收證據：
  - `docs/development/acceptance/main-1600x1000.png`、`main-1024x768.png`：可見格磚倒角高光、atlas 文字、代表物編號與接觸陰影。
  - `docs/development/acceptance/board-fallback-1600x1000.png`：攔截模型後仍以同一套 PBR 格磚與代表物完整可玩。
  - `pnpm test` 30 檔／228 條、`pnpm typecheck`、`pnpm lint`、全量 `pnpm e2e` 26 條全綠。
  - low tier 的材質對照截圖與品質級切換由工單 17 一併驗收。
