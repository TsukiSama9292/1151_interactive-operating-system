# 15: 燈光、HDRI 與後製

**What to build:** 替場景加上真正的光線層次：1K CC0 HDRI 經 `PMREMGenerator` 成為 `scene.environment`，暖色主光投陰影、冷色補光拉輪廓，`ACESFilmicToneMapping` 統一色調，`EffectComposer` 加上低強度 Bloom 與輸出轉換，high tier 再加 SSAO；霧與天空漸層拉出景深。低階與 `prefers-reduced-motion` 可關閉後製。

**Blocked by:** 14（棋盤、代表物、骰子 PBR 材質）

**Status:** completed

- [x] 載入 1K CC0 HDRI，經 `PMREMGenerator` 設為 `scene.environment`；背景使用天空漸層，不出現 HDRI 接縫。
- [x] 主方向光（暖色）投射陰影；Three r187 使用 `PCFShadowMap`，high 解析度 2048、medium 1024、low 關閉。
- [x] 半球補光＋低強度輪廓光；代表物與 GPU 有清楚高光，暗部不死黑。
- [x] `ACESFilmicToneMapping`、`SRGBColorSpace`、曝光 1.0–1.15；畫面色彩與 HUD 一致。
- [x] `EffectComposer`：`RenderPass`＋`UnrealBloomPass`（強度 0.25、門檻 2.2，原訂 0.85 實測見施工補充）＋`OutputPass`；high tier 加半解析度 `SSAOPass`。
- [x] `FogExp2` 顏色與天空一致、密度低；遠景有層次但不霧掉棋盤。
- [x] low tier 可完全關閉後製與陰影；`prefers-reduced-motion` 只關閉動態，不降低材質與後製品質，畫面仍可讀。
- [x] 後製只作用在 3D 畫布，不影響 DOM HUD 文字清晰度與對比。
- [x] 切換品質級時 composer、render target、材質正確重建與 dispose，不洩漏。
- [x] 1600×1000 截圖可見色調映射、柔和光暈與陰影層次；無 WebGL 時仍走 2D 降級。

## 施工補充（實測偏離與原因）

- **Bloom 門檻 2.2（原訂 0.85）**：門檻作用在色調映射前的 HDR 線性值，受光面普遍在 1.5–3 之間；實測 0.85 與 1.0 都會整片泛白（截圖驗證後改 2.2，只讓高光反光發光）。強度 0.25 維持在原訂範圍。
- **PMREM 延到 `requestIdleCallback`**：PMREM 轉換在主執行緒同步執行，軟體渲染下可能阻塞數秒並吞掉走格期間的操作；延遲期間由燈光配置完整可玩，轉換完成後自動套用環境光（素材計數於轉換完成時結算）。
- **軟體渲染器自動降級**：未明確指定品質級且偵測到 SwiftShader／llvmpipe 時，退到 low 且跳過 HDRI（IBL 逐像素採樣在軟體光柵下實測約 1fps）；實機 GPU 維持 high，明確指定品質級（prop／`?quality=`）仍強制該級。FPS 自適應留待工單 17。
- **驗收截圖**：1600×1000 與 1024×768 的 high／low 對照；high 經 `?quality=high` 強制（本機無 GPU）。
