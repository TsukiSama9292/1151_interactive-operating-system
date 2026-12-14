// 畫質級的純函式對應：環境反射強度、後製與陰影規劃、軟體渲染器偵測與品質級解析。
// 工單 17 的 resolveQualityTier 會回傳同一組 QualityTier。

export type QualityTier = "high" | "medium" | "low";

export const QUALITY_TIERS: readonly QualityTier[] = Object.freeze(["high", "medium", "low"]);

/** 字串解析為品質級；非 high／medium／low（含 null／undefined）回 null，交由呼叫端決定預設。 */
export function parseQualityTier(value: string | null | undefined): QualityTier | null {
  return value === "high" || value === "medium" || value === "low" ? value : null;
}

const ENV_INTENSITY: Readonly<Record<QualityTier, number>> = Object.freeze({
  high: 1,
  medium: 0.85,
  low: 0.6,
});

export interface PostFxPlan {
  /** 是否建立 EffectComposer；low 直接 renderer.render。 */
  postFx: boolean;
  shadows: boolean;
  /** 0 表示關閉陰影。 */
  shadowMapSize: number;
  bloom: boolean;
  /** high 才加半解析度 SSAO。 */
  ssao: boolean;
}

const POST_FX: Readonly<Record<QualityTier, PostFxPlan>> = Object.freeze({
  high: Object.freeze({ postFx: true, shadows: true, shadowMapSize: 2048, bloom: true, ssao: true }),
  medium: Object.freeze({ postFx: true, shadows: true, shadowMapSize: 1024, bloom: true, ssao: false }),
  low: Object.freeze({ postFx: false, shadows: false, shadowMapSize: 0, bloom: false, ssao: false }),
});

export function envIntensityForQuality(quality: string | null | undefined): number {
  return quality === "low" ? ENV_INTENSITY.low : quality === "medium" ? ENV_INTENSITY.medium : ENV_INTENSITY.high;
}

// 後製與陰影只由品質級決定；prefers-reduced-motion 只影響動態，不動這裡。
export function postFxForQuality(quality: string | null | undefined): PostFxPlan {
  if (quality === "low") return POST_FX.low;
  if (quality === "medium") return POST_FX.medium;
  return POST_FX.high;
}

const SOFTWARE_RENDERER = /swiftshader|llvmpipe|software/i;

// 無 GPU（CI、遠端桌面、軟體光柵）下後製鏈會把互動回應壓到不可用；
// 未明確指定品質級時退到 low，明確指定（prop 或網址參數）仍強制該級。工單 17 再以 FPS 自適應取代。
export function isSoftwareRenderer(rendererInfo: string | null | undefined): boolean {
  return typeof rendererInfo === "string" && SOFTWARE_RENDERER.test(rendererInfo);
}

export function defaultQualityForRenderer(rendererInfo: string | null | undefined): QualityTier {
  return isSoftwareRenderer(rendererInfo) ? "low" : "high";
}
