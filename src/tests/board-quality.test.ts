import { describe, expect, test } from "vitest";
import {
  defaultQualityForRenderer, envIntensityForQuality, isSoftwareRenderer, parseQualityTier, postFxForQuality,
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
