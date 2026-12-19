// 程序化 PBR 表面貼圖 — 純計算像素陣列，不碰 DOM／WebGL（工單 08）。
// 三種表面（草地／沙地／岩石）以週期值雜訊產生可平鋪亮度細節與由高度轉出的法線；
// 亮度貼圖與頂點色相乘，顏色仍由 tokens 決定，貼圖只負責近看的材質層次。
import { hash01 } from "./board-motion";
import type { TerrainGroup } from "./island-terrain";

export const SURFACE_TEXTURE_SIZE = 256;

/** 表面種類與地形分組共用同一型別，避免兩套字串常數漂移。 */
export type SurfaceTextureKind = TerrainGroup;

export interface GeneratedTexture {
  size: number;
  /** RGBA 緊湊像素（length = size×size×4）。 */
  data: Uint8Array;
}

const KIND_SEED: Record<SurfaceTextureKind, number> = { grass: 101, sand: 202, rock: 303 };

// 週期值雜訊：格點索引以 period 環繞，場在圖寬方向嚴格週期（平鋪無縫）。
function periodicNoise(seed: number, period: number, u: number, v: number): number {
  const wrap = (n: number) => ((n % period) + period) % period;
  const iu = Math.floor(u);
  const iv = Math.floor(v);
  const fu = u - iu;
  const fv = v - iv;
  const su = fu * fu * (3 - 2 * fu);
  const sv = fv * fv * (3 - 2 * fv);
  const at = (dx: number, dy: number) => hash01(seed, wrap(iu + dx) * 131 + wrap(iv + dy) * 17);
  const top = at(0, 0) * (1 - su) + at(1, 0) * su;
  const bottom = at(0, 1) * (1 - su) + at(1, 1) * su;
  return top * (1 - sv) + bottom * sv;
}

function heightAt(kind: SurfaceTextureKind, x: number, y: number): number {
  const seed = KIND_SEED[kind];
  const size = SURFACE_TEXTURE_SIZE;
  // 格距皆整除圖寬 256，雜訊場在圖寬方向嚴格週期（平鋪無縫）。
  if (kind === "grass") {
    // 細葉叢：小格高頻＋中格斑塊，亮度範圍收斂避免閃爍。
    return (
      0.55 * periodicNoise(seed, 32, x / 8, y / 8) +
      0.45 * periodicNoise(seed + 7, 16, x / 16, y / 16)
    );
  }
  if (kind === "sand") {
    // 細沙粒：極高頻顆粒＋柔和波紋。
    return (
      0.6 * periodicNoise(seed, 64, x / 4, y / 4) +
      0.4 * periodicNoise(seed + 3, 32, x / 8, y / 8)
    );
  }
  // 岩石層理：水平岩層帶＋橫向扭曲＋粗粒雜訊，行均值起伏明顯。
  const warp = 10 * periodicNoise(seed + 5, 8, x / 32, y / 32);
  const strata = 0.5 + 0.5 * Math.sin(((y + warp) / size) * Math.PI * 2 * 9);
  return (
    0.55 * strata +
    0.3 * periodicNoise(seed, 16, x / 16, y / 16) +
    0.15 * periodicNoise(seed + 11, 64, x / 4, y / 4)
  );
}

/** 亮度細節貼圖（RGB 同值，配合頂點色相乘）；alpha 固定 255。 */
export function generateDetailTexture(kind: SurfaceTextureKind): GeneratedTexture {
  const size = SURFACE_TEXTURE_SIZE;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const h = heightAt(kind, x, y);
      const v = Math.round(255 * (0.72 + 0.28 * Math.min(1, Math.max(0, h))));
      const o = (y * size + x) * 4;
      data[o] = v;
      data[o + 1] = v;
      data[o + 2] = v;
      data[o + 3] = 255;
    }
  }
  return { size, data };
}

/** 由同一高度場中心差分轉 tangent-space 法線貼圖（wrap 取樣保平鋪）。 */
export function generateNormalTexture(kind: SurfaceTextureKind): GeneratedTexture {
  const size = SURFACE_TEXTURE_SIZE;
  const data = new Uint8Array(size * size * 4);
  const height = (x: number, y: number) =>
    heightAt(kind, ((x % size) + size) % size, ((y % size) + size) % size);
  const strength = 1.6;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (height(x + 1, y) - height(x - 1, y)) * strength;
      const dy = (height(x, y + 1) - height(x, y - 1)) * strength;
      const inv = 1 / Math.hypot(dx, dy, 1);
      const o = (y * size + x) * 4;
      data[o] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      data[o + 1] = Math.round((dy * inv * 0.5 + 0.5) * 255);
      data[o + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      data[o + 3] = 255;
    }
  }
  return { size, data };
}
