# 15: 燈光、HDRI 與後製

**What to build:** 替場景加上真正的光線層次：1K CC0 HDRI 經 `PMREMGenerator` 成為 `scene.environment`，暖色主光投陰影、冷色補光拉輪廓，`ACESFilmicToneMapping` 統一色調，`EffectComposer` 加上低強度 Bloom 與輸出轉換，high tier 再加 SSAO；霧與天空漸層拉出景深。低階與 `prefers-reduced-motion` 可關閉後製。

**Blocked by:** 14（棋盤、代表物、骰子 PBR 材質）

**Status:** ready-for-agent

- [ ] 載入 1K CC0 HDRI，經 `PMREMGenerator` 設為 `scene.environment`；背景使用天空漸層，不出現 HDRI 接縫。
- [ ] 主方向光（暖色）投射陰影；Three r187 使用 `PCFShadowMap`，high 解析度 2048、medium 1024、low 關閉。
- [ ] 半球補光＋低強度輪廓光；代表物與 GPU 有清楚高光，暗部不死黑。
- [ ] `ACESFilmicToneMapping`、`SRGBColorSpace`、曝光 1.0–1.15；畫面色彩與 HUD 一致。
- [ ] `EffectComposer`：`RenderPass`＋`UnrealBloomPass`（強度 0.15–0.25、門檻 0.85）＋`OutputPass`；high tier 加半解析度 `SSAOPass`。
- [ ] `FogExp2` 顏色與天空一致、密度低；遠景有層次但不霧掉棋盤。
- [ ] low tier 可完全關閉後製與陰影；`prefers-reduced-motion` 只關閉動態，不降低材質與後製品質，畫面仍可讀。
- [ ] 後製只作用在 3D 畫布，不影響 DOM HUD 文字清晰度與對比。
- [ ] 切換品質級時 composer、render target、材質正確重建與 dispose，不泄漏。
- [ ] 1600×1000 截圖可見色調映射、柔和光暈與陰影層次；無 WebGL 時仍走 2D 降級。
