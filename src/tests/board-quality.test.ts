import { describe, expect, test } from "vitest";
import {
  adaptiveResolutionStep, createAdaptiveResolution, defaultQualityForRenderer, envIntensityForQuality,
  dynamicsPlanForQuality, isSoftwareRenderer, lodPlanForQuality, parseQualityPreference, parseQualityTier, postFxForQuality, resolveQualityTier,
  type RendererCaps,
} from "../lib/board-quality";

describe("品質級材質參數", () => {
  test("環境反射強度隨品質級遞減，low 仍保留可辨識的反射", () => {
    const high = envIntensityForQuality("high");
    const medium = envIntensityForQuality("medium");
    const low = envIntensityForQuality("low");
    expect(high).toBeGreaterThan(medium);
    expect(medium).toBeGreaterThan(low);
    expect(low).toBeGreaterThan(0);
    expect(high).toBeLessThanOrEqual(1);
  });

  test("未知或缺失的品質級退回 high，不讓材質變成全黑", () => {
    expect(envIntensityForQuality(null)).toBe(envIntensityForQuality("high"));
    expect(envIntensityForQuality(undefined)).toBe(envIntensityForQuality("high"));
    expect(envIntensityForQuality("ultra")).toBe(envIntensityForQuality("high"));
  });
});

describe("品質級後製與陰影規劃", () => {
  test("high 開後製、2048 陰影與 SSAO；medium 降陰影且不加 SSAO", () => {
    const high = postFxForQuality("high");
    expect(high).toMatchObject({ postFx: true, shadows: true, shadowMapSize: 2048, bloom: true, ssao: true });
    const medium = postFxForQuality("medium");
    expect(medium).toMatchObject({ postFx: true, shadows: true, shadowMapSize: 1024, bloom: true, ssao: false });
  });

  test("low 完全關閉後製與陰影，材質與文字仍保留", () => {
    const low = postFxForQuality("low");
    expect(low).toMatchObject({ postFx: false, shadows: false, shadowMapSize: 0, bloom: false, ssao: false });
    expect(envIntensityForQuality("low")).toBeGreaterThan(0);
  });

  test("未知品質級退回 high 的完整規劃", () => {
    expect(postFxForQuality("ultra")).toEqual(postFxForQuality("high"));
  });

  test("LOD 分級：high 細節全開、medium 降貼圖各向異性、low 關次要散佈與裝飾但保格磚造型", () => {
    expect(lodPlanForQuality("high")).toMatchObject({ textureAnisotropy: 8, minorScatter: true, tileOrnaments: true });
    expect(lodPlanForQuality("medium").textureAnisotropy).toBe(4);
    const low = lodPlanForQuality("low");
    expect(low).toMatchObject({ textureAnisotropy: 1, minorScatter: false, tileOrnaments: false });
    expect(lodPlanForQuality("ultra")).toEqual(lodPlanForQuality("high"));
  });

  test("環境動態分級：low 關粒子／蒸氣／雲朵／格磚動態，high 與 medium 全開", () => {
    expect(dynamicsPlanForQuality("low")).toEqual({ particles: false, steam: false, clouds: false, tileMotion: false });
    expect(dynamicsPlanForQuality("high").steam).toBe(true);
    expect(dynamicsPlanForQuality("medium").tileMotion).toBe(true);
    expect(dynamicsPlanForQuality("ultra")).toEqual(dynamicsPlanForQuality("high"));
  });
});

describe("品質級字串解析", () => {
  test("high／medium／low 原樣解析；其餘值、null 與 undefined 回 null", () => {
    expect(parseQualityTier("high")).toBe("high");
    expect(parseQualityTier("medium")).toBe("medium");
    expect(parseQualityTier("low")).toBe("low");
    expect(parseQualityTier("ultra")).toBeNull();
    expect(parseQualityTier("")).toBeNull();
    expect(parseQualityTier(null)).toBeNull();
    expect(parseQualityTier(undefined)).toBeNull();
  });
});

describe("軟體渲染器偵測", () => {
  test("SwiftShader／llvmpipe 字串判為軟體渲染，未指定品質級退到 low", () => {
    expect(isSoftwareRenderer("ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)))")).toBe(true);
    expect(isSoftwareRenderer("llvmpipe (LLVM 15.0.7, 256 bits)")).toBe(true);
    expect(defaultQualityForRenderer("SwiftShader")).toBe("low");
  });

  test("實機 GPU 與未知資訊維持 high", () => {
    expect(isSoftwareRenderer("ANGLE (NVIDIA, NVIDIA GeForce RTX 4060)")).toBe(false);
    expect(isSoftwareRenderer(null)).toBe(false);
    expect(isSoftwareRenderer(undefined)).toBe(false);
    expect(defaultQualityForRenderer("")).toBe("high");
  });
});

describe("依裝置能力選品質級", () => {
  const strong: RendererCaps = {
    webgl2: true, maxTextureSize: 16384, deviceMemoryGb: 8, hardwareConcurrency: 8,
    viewportWidth: 1920, viewportHeight: 1080, rendererInfo: "ANGLE (NVIDIA GeForce RTX 3060)",
  };

  test("強硬體選 high；未知能力（null）不誤降級", () => {
    expect(resolveQualityTier(strong)).toBe("high");
    expect(resolveQualityTier({
      ...strong, deviceMemoryGb: null, hardwareConcurrency: null, maxTextureSize: 0, rendererInfo: null,
    })).toBe("high");
  });

  test("無 WebGL2、軟體渲染、小貼圖上限任一成立即 low", () => {
    expect(resolveQualityTier({ ...strong, webgl2: false })).toBe("low");
    expect(resolveQualityTier({ ...strong, rendererInfo: "SwiftShader Device" })).toBe("low");
    expect(resolveQualityTier({ ...strong, maxTextureSize: 2048 })).toBe("low");
    expect(resolveQualityTier({ ...strong, maxTextureSize: 4096 })).toBe("high");
  });

  test("核心少、記憶體小或 4K 以上視窗退 medium", () => {
    expect(resolveQualityTier({ ...strong, hardwareConcurrency: 4 })).toBe("medium");
    expect(resolveQualityTier({ ...strong, deviceMemoryGb: 2 })).toBe("medium");
    expect(resolveQualityTier({ ...strong, viewportWidth: 2560, viewportHeight: 1440 })).toBe("medium");
    expect(resolveQualityTier({ ...strong, hardwareConcurrency: 6, deviceMemoryGb: 4 })).toBe("high");
  });
});

describe("畫質偏好存檔解析", () => {
  test("合法 mode 原樣回傳；缺失、壞 JSON、未知值一律回 auto", () => {
    expect(parseQualityPreference(JSON.stringify({ mode: "high" }))).toBe("high");
    expect(parseQualityPreference(JSON.stringify({ mode: "low" }))).toBe("low");
    expect(parseQualityPreference(JSON.stringify({ mode: "auto" }))).toBe("auto");
    expect(parseQualityPreference(null)).toBe("auto");
    expect(parseQualityPreference("not-json")).toBe("auto");
    expect(parseQualityPreference(JSON.stringify({ mode: "ultra" }))).toBe("auto");
    expect(parseQualityPreference(JSON.stringify({}))).toBe("auto");
    expect(parseQualityPreference(JSON.stringify(["high"]))).toBe("auto");
  });
});

describe("自適應解析度遲滯", () => {
  test("連續低幀逾時才降一階，不因單幀抖動跳動", () => {
    let state = createAdaptiveResolution(2);
    state = adaptiveResolutionStep(state, 30, 1000);
    expect(state.pixelRatio).toBe(2);
    state = adaptiveResolutionStep(state, 30, 2500);
    expect(state.pixelRatio).toBe(2);
    state = adaptiveResolutionStep(state, 30, 3100);
    expect(state.pixelRatio).toBe(1.75);
  });

  test("中間幀區間重置計時（遲滯），回升需連續高幀且過冷卻期", () => {
    let state = createAdaptiveResolution(2);
    state = adaptiveResolutionStep(state, 30, 0);
    state = adaptiveResolutionStep(state, 50, 1500);
    state = adaptiveResolutionStep(state, 30, 2900);
    expect(state.pixelRatio).toBe(2);
    // 降階後立刻高幀：冷卻期內不回升
    state = adaptiveResolutionStep(state, 30, 5000);
    expect(state.pixelRatio).toBe(1.75);
    state = adaptiveResolutionStep(state, 60, 6000);
    expect(state.pixelRatio).toBe(1.75);
    state = adaptiveResolutionStep(state, 60, 10000);
    expect(state.pixelRatio).toBe(2);
  });

  test("上下界夾在 1 與上限，且上限本身不足 1 時回到 1", () => {
    let state = createAdaptiveResolution(1.25);
    for (let t = 0; t < 20000; t += 1000) state = adaptiveResolutionStep(state, 5, t);
    expect(state.pixelRatio).toBe(1);
    for (let t = 20000; t < 60000; t += 1000) state = adaptiveResolutionStep(state, 120, t);
    expect(state.pixelRatio).toBeLessThanOrEqual(1.25);
    expect(createAdaptiveResolution(0.5).pixelRatio).toBe(1);
  });
});
