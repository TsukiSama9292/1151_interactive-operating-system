// 格位插畫清單：專案原創插畫（地圖.zip 轉檔），與 3D CC0 manifest 分離。
// UI／3D／列印只透過此模組查圖，不硬編路徑與索引對照；缺圖回 null 由呼叫端 fallback。
import tileArtJson from "../data/tile-art.json";

export interface TileArtAsset {
  tileIndex: number;
  id: string;
  /** 地圖.zip 內的原檔名（轉檔映射與來源追溯）。 */
  sourceFile: string;
  path: string;
  printPath: string;
  kind: "tile-art";
  credit: string;
  sourceNote: string;
  rights: "original";
  alt: string;
  bytes: number;
  printBytes: number;
}

export const TILE_ARTS: readonly TileArtAsset[] =
  (tileArtJson as unknown as { tiles: TileArtAsset[] }).tiles;

const byIndex = new Map(TILE_ARTS.map((asset) => [asset.tileIndex, asset]));

export function tileArtFor(
  tileIndex: number,
  registry: readonly TileArtAsset[] = TILE_ARTS,
): TileArtAsset | null {
  if (registry === TILE_ARTS) return byIndex.get(tileIndex) ?? null;
  return registry.find((asset) => asset.tileIndex === tileIndex) ?? null;
}

/** runtime WebP 路徑；查無登記回 null（呼叫端退回向量圖案）。 */
export function tileArtSrc(tileIndex: number): string | null {
  return tileArtFor(tileIndex)?.path ?? null;
}

/** 列印 JPEG 路徑（供列印產生器嵌入）；查無登記回 null。 */
export function tileArtPrintSrc(tileIndex: number): string | null {
  return tileArtFor(tileIndex)?.printPath ?? null;
}
