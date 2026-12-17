// 有機島嶼地形 — 純計算高度場，不碰 WebGL／DOM。
// 海岸線以角度函式產生（海灣＋岬角），地形由高度剖面＋局部沙丘／池塘／斷崖組成；
// 棋盤環下方刻意壓平，保證格磚站位與既有版位規格一致（工單 07）。
import type { QualityTier } from "./board-quality";

export const COAST_BASE_RADIUS = 5.2;
/** 海灣中心角（西北側，遠離預設鏡頭的南側前景）。 */
export const BAY_ANGLE = 2.2;
/** 岬角中心角（東南側）。 */
export const CAPE_ANGLE = -0.7;
/** 小池塘中心 [x, z]，在棋盤環外圍東側草地沙丘坡上（海岸比 t≈0.75，非沙灘帶）。 */
export const POND_CENTER: readonly [number, number] = [4.15, -0.9];
const POND_RADIUS = 0.62;
/** 觀景平台位置 [x, z]：西北沙丘頂，可俯瞰海灣。 */
export const LOOKOUT_CENTER: readonly [number, number] = [-4.3, -1.5];
/** 碼頭到中央廣場的步道起訖點 [x, z]（起點在南岸沙灘邊，不入水）。 */
export const PATH_FROM: readonly [number, number] = [0.3, 4.55];
export const PATH_TO: readonly [number, number] = [0, 2.0];
const PATH_HALF_WIDTH = 0.3;

const TAU = Math.PI * 2;
function angularDistance(a: number, b: number): number {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}
const gauss = (d: number, sigma: number) => Math.exp(-(d * d) / (2 * sigma * sigma));
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** 海岸線半徑：基底圓＋多頻不規則，海灣處內縮、岬角處外凸。 */
export function coastRadius(angle: number): number {
  const wobble =
    1 +
    0.055 * Math.sin(3 * angle + 1.3) +
    0.035 * Math.sin(7 * angle + 0.6) +
    0.02 * Math.sin(11 * angle);
  const bay = -0.16 * gauss(angularDistance(angle, BAY_ANGLE), 0.35);
  const cape = 0.17 * gauss(angularDistance(angle, CAPE_ANGLE), 0.4);
  return COAST_BASE_RADIUS * (wobble + bay + cape);
}

// 沙丘中心（離棋盤環格位至少 1.2 距離，避免頂穿格磚）。
const DUNES: readonly { x: number; z: number; amp: number; sigma: number }[] = [
  { x: 4.4, z: 0.3, amp: 0.32, sigma: 0.9 },
  { x: -4.3, z: -1.5, amp: 0.26, sigma: 0.85 },
  { x: 0.5, z: -4.4, amp: 0.24, sigma: 0.8 },
];

/** 步道距離：點到「碼頭→廣場」線段的距離。 */
export function islandPathDistance(x: number, z: number): number {
  const [ax, az] = PATH_FROM;
  const [bx, bz] = PATH_TO;
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  const t = clamp01(((x - ax) * dx + (z - az) * dz) / len2);
  return Math.hypot(x - (ax + dx * t), z - (az + dz * t));
}

function coastT(x: number, z: number): number {
  const r = Math.hypot(x, z);
  return r / coastRadius(Math.atan2(z, x));
}

/**
 * 地形高度（世界單位）：
 * 廣場平坦 0.075 → 階梯草地（壓在格磚底面 0.03 以下）→ 沙灘微升 →
 * 岸邊斷崖陡降 → 入水低於水面（下限 -0.6）；沙丘與池塘為局部疊加。
 */
export function terrainHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const t = coastT(x, z);
  let h: number;
  if (r <= 2.05) h = 0.07;
  else if (r < 2.55) h = lerp(0.07, 0, smooth((r - 2.05) / 0.5));
  else if (t < 0.8) {
    // 草地階地：緩坡量化成階＋微起伏，總高不超過 0.02（在格磚底面下）。
    const step = Math.floor((t - 0.55) / 0.09);
    h = step * 0.008 + 0.006 * Math.sin(r * 2.6 + Math.atan2(z, x) * 2);
  } else if (t < 0.97) h = lerp(0.01, 0.06, smooth((t - 0.8) / 0.17));
  else if (t < 1.03) h = lerp(0.06, -0.35, smooth((t - 0.97) / 0.06)); // 斷崖
  else h = lerp(-0.35, -0.55, smooth((t - 1.03) / 0.27));
  // 沙丘與池塘只在棋盤環外生效：以棋盤外框（半邊 3.4）的距離衰減，
  // 確保包覆格磚底面（0.03）以內的區域完全不受局部地形影響。
  const outsideRect = Math.hypot(
    Math.max(0, Math.abs(x) - 3.4),
    Math.max(0, Math.abs(z) - 3.4)
  );
  const localFactor = clamp01((outsideRect - 0.1) / 0.7);
  for (const dune of DUNES) {
    h += dune.amp * gauss(Math.hypot(x - dune.x, z - dune.z), dune.sigma) * localFactor;
  }
  h -= 0.3 * gauss(Math.hypot(x - POND_CENTER[0], z - POND_CENTER[1]), 0.55) * localFactor;
  return Math.max(-0.6, h);
}

export type IslandSurface = "plaza" | "path" | "grass" | "sand" | "rock" | "pond";

/** 表面分類（頂點色與材質切換共用）：池塘優先，其次廣場、步道、斷崖、沙灘、草地。 */
export function surfaceKindAt(x: number, z: number): IslandSurface {
  if (Math.hypot(x - POND_CENTER[0], z - POND_CENTER[1]) < POND_RADIUS) return "pond";
  const r = Math.hypot(x, z);
  if (r <= 2.05) return "plaza";
  if (r > 2.05 && islandPathDistance(x, z) < PATH_HALF_WIDTH) return "path";
  const t = coastT(x, z);
  if (t > 0.96 && t <= 1.04) return "rock";
  if (t > 0.8) return "sand";
  return "grass";
}

export type TerrainGroup = "grass" | "sand" | "rock";

/** 地形材質分組：草地／沙地（含池塘）／岩石（含路徑與廣場），供依表面套用 PBR 貼圖。 */
export function terrainGroupAt(x: number, z: number): TerrainGroup {
  const kind = surfaceKindAt(x, z);
  if (kind === "grass") return "grass";
  if (kind === "sand" || kind === "pond") return "sand";
  return "rock";
}

/** 岸線浪花帶：海岸比接近 1 的窄帶（水面接觸處），頂點色在此轉白形成浪花線。 */
export function foamBand(x: number, z: number): boolean {
  const t = coastT(x, z);
  return t >= 0.985 && t <= 1.02;
}

/** 依品質級的地形網格邊段數（偶數，讓頂點落在中心軸上）。 */
export function segmentsForQuality(quality: QualityTier | null | undefined): number {
  if (quality === "low") return 44;
  if (quality === "medium") return 72;
  return 110;
}
