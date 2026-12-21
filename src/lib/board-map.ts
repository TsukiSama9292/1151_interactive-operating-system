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

export interface BoardDirectionArrow {
  /** 起始格位 index（0..19）。 */
  from: number;
  /** 前進目標格位 index；起點徽章為 1（起點向左的第一步）。 */
  to: number;
  /** 座標（相對 boardRect 左上角的原圖 px）；箭頭置於起點格下緣稍下方。 */
  x: number;
  y: number;
  /** 箭頭方向（度，0=向右、順時針為正）；起點箭頭向左為 180。 */
  angle: number;
  /** 起點專用小箭頭：置於起點格正下方一點點，指向左邊。 */
  start?: boolean;
}

/**
 * 地圖箭頭：只有起點下方一點點的一個向左小箭頭（從起點沿底邊往左走的第一步）。
 * 置於起點格（index 0）下緣稍下方、指向左邊；其餘格位不畫箭頭，避免遮圖。
 * 座標相對 boardRect，供 2D 與列印覆蓋層共用同一份定義。
 */
export function boardDirectionArrows(): BoardDirectionArrow[] {
  const [bx0, by0] = BOARD_MAP.boardRect;
  const startRect = BOARD_MAP.cellRects["0"];
  if (!startRect) return [];
  return [
    {
      from: 0,
      to: 1,
      x: (startRect[0] + startRect[2]) / 2 - bx0,
      // 起點格下緣再往下一點點（約格高的 9%）。
      y: startRect[3] - by0 + 36,
      angle: 180,
      start: true,
    },
  ];
}
