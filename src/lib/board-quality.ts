// 畫質級與材質參數的純對應：品質級只影響環境反射強度，不影響可讀性。
// 工單 17 的 resolveQualityTier 會回傳同一組 QualityTier。

export type QualityTier = "high" | "medium" | "low";

export const QUALITY_TIERS: readonly QualityTier[] = Object.freeze(["high", "medium", "low"]);

const ENV_INTENSITY: Readonly<Record<QualityTier, number>> = Object.freeze({
  high: 1,
  medium: 0.85,
  low: 0.6,
});

export function envIntensityForQuality(quality: string | null | undefined): number {
  return quality === "low" ? ENV_INTENSITY.low : quality === "medium" ? ENV_INTENSITY.medium : ENV_INTENSITY.high;
}
