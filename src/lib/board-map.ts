// 整張棋盤地圖登記：2D 背景與列印鋪圖共用（原圖 board-map.jpg 不進版控，
// 由 scripts/convert_board_map.py 轉檔）；格界為原圖 px 座標。
import boardMapJson from "../data/board-map.json";

export interface BoardMapTileThumb {
  tileIndex: number;
  id: string;
  path: string;
  bytes: number;
}

export interface BoardMapRegistry {
  sourceNote: string;
  webPath: string;
  printPath: string;
  webBytes: number;
  printBytes: number;
  /** 棋盤外框 [x0, y0, x1, y1]（原圖 px）。 */
  boardRect: [number, number, number, number];
  gridX: number[];
  gridY: number[];
  cellRects: Record<string, [number, number, number, number]>;
  tiles: BoardMapTileThumb[];
}

export const BOARD_MAP = boardMapJson as unknown as BoardMapRegistry;

const thumbByIndex = new Map(BOARD_MAP.tiles.map((tile) => [tile.tileIndex, tile]));

/** 小地圖格位縮圖路徑；查無回 null（呼叫端退回圖示）。 */
export function boardTileThumbSrc(tileIndex: number): string | null {
  return thumbByIndex.get(tileIndex)?.path ?? null;
}
