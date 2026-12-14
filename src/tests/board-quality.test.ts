import { describe, expect, test } from "vitest";
import { envIntensityForQuality } from "../lib/board-quality";

describe("品質級材質參數", () => {
  test("環境反射強度随品質級遞減，low 仍保留可辨識的反射", () => {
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
