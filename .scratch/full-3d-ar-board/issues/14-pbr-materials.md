# 14: 棋盤、代表物、骰子 PBR 材質

**What to build:** 把棋盤磚、玩家代表物與骰子從「單色 primitive」升級為有倒角、有厚度、有 PBR 材質的物件：20 格磚有 bevel 與側面 AO，格位文字用 canvas atlas 保持清晰；代表物是圓角方塊＋釉面高光＋編號；骰子是象牙白圓角立方體、點數有凹陷與陰影。所有材質吃 `scene.environment`，四色仍從 CSS token 讀取。

**Blocked by:** 13（素材管線與島嶼地標）

**Status:** ready-for-agent

- [ ] 20 格磚改用倒角幾何（`RoundedBoxGeometry` 或自訂 bevel），有厚度與側面明暗，不再是薄片。
- [ ] 格位型別色、圖示與文字仍可辨識；文字以 canvas atlas 合併成少量貼圖，遠近視角都清楚，不模糊。
- [ ] 棋盤格磚有 albedo／normal／roughness／AO 貼圖或程序化等效材質，粗糙度與金屬度一致。
- [ ] 代表物為圓角方塊＋釉面 `MeshPhysicalMaterial`＋編號 decal；四色從 token 讀取，不寫死色值。
- [ ] 代表物有接觸陰影與落地重量感；編號在 2 公尺投影距離可讀。
- [ ] 骰子為象牙白圓角立方體，點數有凹陷（normal map 或幾何內凹）與陰影，六面點數正確。
- [ ] 所有材質吃 `scene.environment`；`envMapIntensity` 可依品質級調整。
- [ ] 幾何、貼圖、材質集中建立與 dispose；切換品質或卸載場景不泄漏。
- [ ] 既有 `board-scene` 純函式測試與 AR 疊合不受影響；E2E 走格、答題、撤回維持綠燈。
- [ ] 1600×1000 截圖可見倒角高光、格位文字與代表物編號；low tier 下材質仍可辨識。
