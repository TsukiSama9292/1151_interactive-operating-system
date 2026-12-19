// 畫質級的純函式對應：環境反射強度、後製與陰影規劃、軟體渲染器偵測、
// 品質級／偏好解析、依裝置能力選級（resolveQualityTier）與自適應解析度遲滯。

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

export interface DynamicsPlan {
  /** 塵埃／螢火粒子。 */
  particles: boolean;
  /** 資料中心蒸氣。 */
  steam: boolean;
  /** 雲朵。 */
  clouds: boolean;
  /** 格磚主題模型動態（風機、漂浮、微光）。 */
  tileMotion: boolean;
}

const DYNAMICS: Readonly<Record<QualityTier, DynamicsPlan>> = Object.freeze({
  high: Object.freeze({ particles: true, steam: true, clouds: true, tileMotion: true }),
  medium: Object.freeze({ particles: true, steam: true, clouds: false, tileMotion: true }),
  low: Object.freeze({ particles: false, steam: false, clouds: false, tileMotion: false }),
});

export interface LodPlan {
  /** 程序化貼圖各向異性上限（依品質級）。 */
  textureAnisotropy: number;
  /** 次要散佈物（灌木／岩石）是否顯示。 */
  minorScatter: boolean;
  /** 格磚裝飾件（碑翼、頂珠）是否顯示。 */
  tileOrnaments: boolean;
}

const LOD: Readonly<Record<QualityTier, LodPlan>> = Object.freeze({
  high: Object.freeze({ textureAnisotropy: 8, minorScatter: true, tileOrnaments: true }),
  medium: Object.freeze({ textureAnisotropy: 4, minorScatter: true, tileOrnaments: true }),
  low: Object.freeze({ textureAnisotropy: 1, minorScatter: false, tileOrnaments: false }),
});

/** LOD 分級（工單 12）：low 只關次要散佈與裝飾，格磚主題造型與地標保留。 */
export function lodPlanForQuality(quality: string | null | undefined): LodPlan {
  if (quality === "low") return LOD.low;
  if (quality === "medium") return LOD.medium;
  return LOD.high;
}

/** 環境動態分級（工單 11）：low 關閉非必要粒子／蒸氣／雲朵與格磚動態，海鳥與水面保留。 */
export function dynamicsPlanForQuality(quality: string | null | undefined): DynamicsPlan {
  if (quality === "low") return DYNAMICS.low;
  if (quality === "medium") return DYNAMICS.medium;
  return DYNAMICS.high;
}

const SOFTWARE_RENDERER = /swiftshader|llvmpipe|software/i;

// 無 GPU（CI、遠端桌面、軟體光柵）下後製鏈會把互動回應壓到不可用；
// 未明確指定品質級時退到 low，明確指定（prop 或網址參數）仍強制該級。
// 執行期再由自適應解析度依 FPS 階梯調整 DPR（見 adaptiveResolutionStep）。
export function isSoftwareRenderer(rendererInfo: string | null | undefined): boolean {
  return typeof rendererInfo === "string" && SOFTWARE_RENDERER.test(rendererInfo);
}

export function defaultQualityForRenderer(rendererInfo: string | null | undefined): QualityTier {
  return resolveQualityTier({
    webgl2: true, maxTextureSize: 0, deviceMemoryGb: null, hardwareConcurrency: null,
    viewportWidth: 0, viewportHeight: 0, rendererInfo,
  });
}

export interface RendererCaps {
  webgl2: boolean;
  /** 0 表示未知（探測不到），不以此降級。 */
  maxTextureSize: number;
  /** navigator.deviceMemory（GB）；不支援的平台為 null。 */
  deviceMemoryGb: number | null;
  hardwareConcurrency: number | null;
  viewportWidth: number;
  viewportHeight: number;
  rendererInfo?: string | null;
}

/**
 * 依裝置能力選品質級（純函式）：
 * 無 WebGL2／軟體渲染／貼圖上限過小 → low；核心少、記憶體小或 4K 級視窗 → medium；其餘 high。
 * 未知能力（null／0）不降級。減少動態偏好不參與選級（只影響動態，不影響畫質）。
 */
const TEXTURE_SIZE_LOW_CEILING = 4096;
const MEDIUM_CORES_MAX = 4;
const MEDIUM_MEMORY_GB_MIN = 4;
const LARGE_VIEWPORT_PIXELS = 2560 * 1440;

export function resolveQualityTier(caps: RendererCaps): QualityTier {
  if (!caps.webgl2) return "low";
  if (isSoftwareRenderer(caps.rendererInfo)) return "low";
  if (caps.maxTextureSize > 0 && caps.maxTextureSize < TEXTURE_SIZE_LOW_CEILING) return "low";
  if (caps.hardwareConcurrency !== null && caps.hardwareConcurrency <= MEDIUM_CORES_MAX) return "medium";
  if (caps.deviceMemoryGb !== null && caps.deviceMemoryGb < MEDIUM_MEMORY_GB_MIN) return "medium";
  if (caps.viewportWidth * caps.viewportHeight >= LARGE_VIEWPORT_PIXELS) return "medium";
  return "high";
}

export type QualityPreference = "auto" | QualityTier;

/** 解析 `monopoly-ai-quality-v1` 存檔內容；任何不合法形狀都回 auto（與遊戲存檔分離）。 */
export function parseQualityPreference(raw: string | null | undefined): QualityPreference {
  if (!raw) return "auto";
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) return "auto";
    const mode = (parsed as { mode?: unknown }).mode;
    return mode === "auto" || mode === "high" || mode === "medium" || mode === "low" ? mode : "auto";
  } catch {
    return "auto";
  }
}

/** 序列化偏好設定（寫入 monopoly-ai-quality-v1）。 */
export function serializeQualityPreference(preference: QualityPreference): string {
  return JSON.stringify({ mode: preference });
}

export interface AdaptiveResolutionState {
  pixelRatio: number;
  cap: number;
  badSince: number | null;
  goodSince: number | null;
  lastChangeAt: number;
}

const ADAPTIVE_MIN_RATIO = 1;
const ADAPTIVE_STEP = 0.25;
const ADAPTIVE_BAD_FPS = 45;
const ADAPTIVE_GOOD_FPS = 58;
const ADAPTIVE_BAD_MS = 2000;
const ADAPTIVE_GOOD_MS = 3500;
const ADAPTIVE_COOLDOWN_MS = 3000;

export function createAdaptiveResolution(cap: number): AdaptiveResolutionState {
  const ceiling = Math.max(ADAPTIVE_MIN_RATIO, cap);
  return { pixelRatio: ceiling, cap: ceiling, badSince: null, goodSince: null, lastChangeAt: 0 };
}

/**
 * 自適應解析度一步（純函式）：持續低幀逾時降一階；持續高幀且過冷卻期才回升，
 * 中間幀區兩側計時都重置，形成遲滯避免跳動。回傳新狀態（不修改輸入）。
 */
export function adaptiveResolutionStep(
  state: AdaptiveResolutionState, fps: number, nowMs: number
): AdaptiveResolutionState {
  let { pixelRatio, badSince, goodSince, lastChangeAt } = state;
  if (fps < ADAPTIVE_BAD_FPS) {
    badSince ??= nowMs;
    goodSince = null;
    if (nowMs - badSince >= ADAPTIVE_BAD_MS && pixelRatio > ADAPTIVE_MIN_RATIO) {
      pixelRatio = Math.max(ADAPTIVE_MIN_RATIO, pixelRatio - ADAPTIVE_STEP);
      badSince = null;
      lastChangeAt = nowMs;
    }
  } else if (fps > ADAPTIVE_GOOD_FPS) {
    goodSince ??= nowMs;
    badSince = null;
    if (
      pixelRatio < state.cap
      && nowMs - goodSince >= ADAPTIVE_GOOD_MS
      && nowMs - lastChangeAt >= ADAPTIVE_COOLDOWN_MS
    ) {
      pixelRatio = Math.min(state.cap, pixelRatio + ADAPTIVE_STEP);
      goodSince = nowMs;
      lastChangeAt = nowMs;
    }
  } else {
    badSince = null;
    goodSince = null;
  }
  return { pixelRatio, cap: state.cap, badSince, goodSince, lastChangeAt };
}
