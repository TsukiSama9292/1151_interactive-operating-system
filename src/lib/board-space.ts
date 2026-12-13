// 3D 棋盤空間規格 — 純計算，不碰 WebGL／DOM／相機。
// 3D 主視圖、小地圖、相機 AR 與列印素材共用同一份格位資料，避免多套座標各自為政。
import { ringCell } from "./ui";
import type { Tile } from "./types";

export interface BoardSpaceOptions {
  tileSize?: number;
  gap?: number;
  elevation?: number;
}

export const BOARD_SPACE_DEFAULTS = Object.freeze({
  tileSize: 1,
  gap: 0.12,
  elevation: 0.18,
});

export interface TileSpace {
  index: number;
  type: Tile["type"];
  name: string;
  level?: number;
  row: number;
  col: number;
  /** [x, y, z]；y 為格磚中心高度（頂面＝y + 厚度/2，渲染層決定厚度）。 */
  position: [number, number, number];
  /** 讓格磚正面朝外（+z 為 0）；只使用 0／±π/2／π，保持格磚軸對齊不互相重疊。 */
  rotationY: number;
  /** [寬, 深]。 */
  size: [number, number];
  /** 朝棋盤外側的邊法向量（軸對齊單位向量）。 */
  outward: [number, number];
}

// 格位型別 → 設計 token；3D、小地圖與 AR 光環共用，避免各自寫死顏色。
export const TILE_TYPE_TOKENS: Readonly<Record<Tile["type"], string>> = Object.freeze({
  start: "--tile-start",
  quiz: "--tile-quiz",
  event: "--tile-event",
  chance: "--tile-chance",
  fate: "--tile-fate",
  jail: "--tile-jail",
});

export function tileColorToken(type: string): string {
  // 只認自己的鍵，避免 "toString" 等原型鍵回傳非 token 的函式。
  return Object.prototype.hasOwnProperty.call(TILE_TYPE_TOKENS, type)
    ? TILE_TYPE_TOKENS[type as Tile["type"]]
    : "--c-accent";
}

export interface BoardSpace {
  side: number;
  tileSize: number;
  gap: number;
  /** 棋盤中心到最外緣的距離（世界單位）。 */
  extent: number;
  tiles: TileSpace[];
  byIndex: Record<number, TileSpace>;
}

function finiteOr(value: number | undefined, fallback: number, name: string) {
  if (value === undefined) return fallback;
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new Error(`board space ${name} must be a non-negative finite number`);
  }
  return value;
}

// 由 board.json 建立 20 格世界座標；資料筆數或索引不符時直接報錯，不猜測。
export function createBoardSpace(
  board: { size?: number; tiles: Tile[] },
  options: BoardSpaceOptions = {}
): BoardSpace {
  if (!board || !Array.isArray(board.tiles)) throw new Error("board space needs a tiles array");
  const tileSize = finiteOr(options.tileSize, BOARD_SPACE_DEFAULTS.tileSize, "tileSize");
  const gap = finiteOr(options.gap, BOARD_SPACE_DEFAULTS.gap, "gap");
  const elevation = finiteOr(options.elevation, BOARD_SPACE_DEFAULTS.elevation, "elevation");
  if (tileSize <= 0) throw new Error("board space tileSize must be greater than 0");

  const side = board.size ?? (board.tiles.length + 4) / 4;
  if (!Number.isInteger(side) || side < 2) throw new Error(`board space side ${side} is invalid`);
  const expected = (side - 1) * 4;
  if (board.tiles.length !== expected) {
    throw new Error(`board has ${board.tiles.length} tiles; ring side ${side} needs ${expected}`);
  }

  const stride = tileSize + gap;
  const half = ((side - 1) * stride) / 2;
  const byIndex: Record<number, TileSpace> = {};
  const tiles: TileSpace[] = [];

  for (const source of board.tiles) {
    if (!Number.isInteger(source.index) || source.index < 0 || source.index >= expected) {
      throw new Error(`tile index ${source.index} is out of range 0..${expected - 1}`);
    }
    if (byIndex[source.index]) throw new Error(`tile index ${source.index} is duplicated`);
    const { row, col } = ringCell(source.index, side);
    const x = col * stride - half;
    const z = row * stride - half;
    // 依所在邊給邊法向量，四角歸屬於前一段；保持 0／90／180 度旋轉，格磚不會斜切重疊。
    const step = side - 1;
    let outward: [number, number];
    if (source.index <= step) outward = [0, 1];
    else if (source.index <= step * 2) outward = [-1, 0];
    else if (source.index <= step * 3) outward = [0, -1];
    else outward = [1, 0];
    const tile: TileSpace = {
      index: source.index,
      type: source.type,
      name: source.name,
      ...(source.level === undefined ? {} : { level: source.level }),
      row,
      col,
      position: [x, elevation, z],
      rotationY: Math.atan2(outward[0], outward[1]),
      size: [tileSize, tileSize],
      outward,
    };
    byIndex[tile.index] = tile;
    tiles.push(tile);
  }

  tiles.sort((a, b) => a.index - b.index);
  return {
    side,
    tileSize,
    gap,
    extent: half + tileSize / 2,
    tiles,
    byIndex,
  };
}

// 走路路徑：不含起點、含落點；index 增加方向與棋盤一致，可繞過 GO。
export function walkPath(start: number, steps: number, boardSize: number): number[] {
  if (!Number.isInteger(boardSize) || boardSize <= 0) throw new Error(`board size ${boardSize} is invalid`);
  if (!Number.isInteger(start) || start < 0 || start >= boardSize) {
    throw new Error(`start ${start} is outside 0..${boardSize - 1}`);
  }
  if (!Number.isInteger(steps) || steps < 0) throw new Error(`steps ${steps} must be a non-negative integer`);
  return Array.from({ length: steps }, (_, i) => (start + i + 1) % boardSize);
}

export interface CameraSpec {
  target: [number, number, number];
  distance: number;
  /** 相機視線與水平面的夾角（弧度）：0 = 水平、π/2 = 正俯視。 */
  pitch: number;
  /** 繞 Y 軸旋轉（弧度）：0 = 從 +z 朝 -z 看。 */
  yaw: number;
}

export interface CameraBounds {
  minDistance: number;
  maxDistance: number;
  minPitch: number;
  maxPitch: number;
  panLimit: number;
}

// 相機視覺常數集中一處；數值皆為棋盤跨距的比例，換棋盤尺寸時自動縮放。
export const CAMERA_DEFAULTS = Object.freeze({
  minDistanceFactor: 0.5,
  maxDistanceFactor: 2.2,
  minPitch: 0.2,
  maxPitch: 1.4,
  homeDistanceRatio: 0.55,
  homePitchRatio: 0.55,
});

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

// 相機邊界由棋盤尺寸派生：越大的棋盤需要拉得越遠、平移範圍越大。
export function cameraBounds(space: BoardSpace): CameraBounds {
  const span = space.extent * 2;
  return {
    minDistance: span * CAMERA_DEFAULTS.minDistanceFactor,
    maxDistance: span * CAMERA_DEFAULTS.maxDistanceFactor,
    minPitch: CAMERA_DEFAULTS.minPitch,
    maxPitch: CAMERA_DEFAULTS.maxPitch,
    panLimit: space.extent,
  };
}

// 預設原視角（尚未跟隨任何代表物時）；玩家調過相機時，渲染層應保存自己的 CameraSpec，
// 跟隨結束後用 lerpCamera 回到該視角，而不是回到這個固定值。
export function homeCamera(space: BoardSpace): CameraSpec {
  const bounds = cameraBounds(space);
  return clampCamera({
    target: [0, 0, 0],
    distance: bounds.minDistance + (bounds.maxDistance - bounds.minDistance) * CAMERA_DEFAULTS.homeDistanceRatio,
    pitch: bounds.minPitch + (bounds.maxPitch - bounds.minPitch) * CAMERA_DEFAULTS.homePitchRatio,
    yaw: 0,
  }, bounds);
}

// 跟隨當前代表物：目標點移到該格，距離／俯仰／水平角沿用 base（預設原視角），
// 讓渲染層可傳入玩家調整過的視角，動畫結束後再過渡回 base。
export function followCamera(space: BoardSpace, tileIndex: number, base: CameraSpec = homeCamera(space)): CameraSpec {
  const tile = space.byIndex[tileIndex];
  if (!tile) throw new Error(`tile ${tileIndex} is not on the board`);
  const from = clampCamera(base, cameraBounds(space));
  return { ...from, target: [tile.position[0], from.target[1], tile.position[2]] };
}

// 夾取相機狀態：任何越界或缺失值都回傳合法值，不拋例外中斷渲染。
export function clampCamera(spec: Partial<CameraSpec> | null | undefined, bounds: CameraBounds): CameraSpec {
  const safe = spec ?? {};
  const number = (value: unknown, fallback: number, min: number, max: number) => {
    if (typeof value !== "number" || Number.isNaN(value)) return fallback;
    if (value === Infinity) return max;
    if (value === -Infinity) return min;
    return value;
  };
  const target = Array.isArray(safe.target) ? safe.target : [];
  return {
    target: [
      clamp(number(target[0], 0, -bounds.panLimit, bounds.panLimit), -bounds.panLimit, bounds.panLimit),
      clamp(number(target[1], 0, 0, bounds.panLimit), 0, bounds.panLimit),
      clamp(number(target[2], 0, -bounds.panLimit, bounds.panLimit), -bounds.panLimit, bounds.panLimit),
    ],
    distance: clamp(number(safe.distance, bounds.minDistance, bounds.minDistance, bounds.maxDistance), bounds.minDistance, bounds.maxDistance),
    pitch: clamp(number(safe.pitch, bounds.minPitch, bounds.minPitch, bounds.maxPitch), bounds.minPitch, bounds.maxPitch),
    yaw: typeof safe.yaw === "number" && Number.isFinite(safe.yaw) ? safe.yaw : 0,
  };
}

// 相機平滑過渡：t 會先夾到 0..1，渲染層只需每幀傳入進度。
export function lerpCamera(from: CameraSpec, to: CameraSpec, t: number): CameraSpec {
  const k = clamp(Number.isFinite(t) ? t : 0, 0, 1);
  const mix = (a: number, b: number) => a + (b - a) * k;
  return {
    target: [mix(from.target[0], to.target[0]), mix(from.target[1], to.target[1]), mix(from.target[2], to.target[2])],
    distance: mix(from.distance, to.distance),
    pitch: mix(from.pitch, to.pitch),
    yaw: mix(from.yaw, to.yaw),
  };
}

export interface MinimapCell {
  index: number;
  type: Tile["type"];
  row: number;
  col: number;
  /** 正規化中心點（0..1），x 向右、y 向下，與 2D 棋盤方向一致。 */
  x: number;
  y: number;
  /** 正規化邊長（1 / side）。 */
  size: number;
}

export function minimapLayout(space: BoardSpace): MinimapCell[] {
  return space.tiles.map((tile) => ({
    index: tile.index,
    type: tile.type,
    row: tile.row,
    col: tile.col,
    x: (tile.col + 0.5) / space.side,
    y: (tile.row + 0.5) / space.side,
    size: 1 / space.side,
  }));
}

export interface BoardImageRefs {
  boardOrigin: number[];
  cell: number;
}

// 與 ar-render 共用的「棋盤座標」公式；AR 投影器再把這個點映到影像座標。
export function boardPointForCell(row: number, col: number, refs: BoardImageRefs): [number, number] {
  return [
    refs.boardOrigin[0] + (col + 0.5) * refs.cell,
    refs.boardOrigin[1] + (row + 0.5) * refs.cell,
  ];
}

export function tileArAnchor(tile: TileSpace, refs: BoardImageRefs): [number, number] {
  return boardPointForCell(tile.row, tile.col, refs);
}

export type BoardProjector = (x: number, y: number) => number[] | null;

// 3D 格位 → 相機影像座標；投影器由 createProjector（ar-render）提供，缺少時回 null。
export function projectTileAnchor(
  tile: TileSpace,
  project: BoardProjector | null | undefined,
  refs: BoardImageRefs
): number[] | null {
  if (!project) return null;
  const [bx, by] = tileArAnchor(tile, refs);
  return project(bx, by);
}
