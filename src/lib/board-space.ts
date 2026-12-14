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

// 相機視覺常數集中一處；距離與俯仰是舞台世界單位的絕對上限（規格 15°–75°、8–30）。
export const CAMERA_LIMITS: Readonly<{
  fovDeg: number; minDistance: number; maxDistance: number; minPitch: number; maxPitch: number;
}> = Object.freeze({
  fovDeg: 42,
  minDistance: 8,
  maxDistance: 30,
  minPitch: Math.PI / 12,
  maxPitch: (5 * Math.PI) / 12,
});

// 建立鏡頭、首頁與跟隨的預設值；畫面占比由 cameraCoverage 反推距離，不寫死距離。
export const CAMERA_DEFAULTS = Object.freeze({
  homePitch: (38 * Math.PI) / 180,
  homeYaw: Math.PI / 4,
  homeFillRatio: 0.68,
  // 鏡頭略往南看，把島嶼往上抬，讓底部行動列不遮住近端格位。
  homeTargetZ: 1.4,
  followDistanceScale: 0.72,
  introPitch: (17 * Math.PI) / 180,
  introDistance: 26,
  introYawSwing: 0.55,
  introDurationMs: 2000,
  focusDurationMs: 480,
  followDurationMs: 600,
  restoreDurationMs: 800,
});

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
// 選用參數的防呆：非有限或非正數一律退回預設值。
const positive = (value: number, fallback: number) => (Number.isFinite(value) && value > 0 ? value : fallback);

// 全幅舞台的窄版斷點；src/styles/app.css 的 @media (max-width: 1100px) 必須同步。
export const NARROW_STAGE_QUERY = "(max-width: 1100px)";

// 相機邊界由舞台規格決定：俯仰與距離是絕對值，平移限制在島嶼外環內。
export function cameraBounds(space: BoardSpace): CameraBounds {
  return {
    minDistance: CAMERA_LIMITS.minDistance,
    maxDistance: CAMERA_LIMITS.maxDistance,
    minPitch: CAMERA_LIMITS.minPitch,
    maxPitch: CAMERA_LIMITS.maxPitch,
    panLimit: space.extent,
  };
}

export interface CameraCoverage {
  /** 棋盤在畫面寬度中的占比（0–1）。 */
  width: number;
  /** 棋盤在畫面高度中的占比（0–1）。 */
  height: number;
}

export interface CameraCoverageOptions {
  fovDeg?: number;
  aspect?: number;
}

type Vec3 = [number, number, number];

function cameraPosition(spec: CameraSpec): Vec3 {
  const cp = Math.cos(spec.pitch);
  return [
    spec.target[0] + spec.distance * cp * Math.sin(spec.yaw),
    spec.target[1] + spec.distance * Math.sin(spec.pitch),
    spec.target[2] + spec.distance * cp * Math.cos(spec.yaw),
  ];
}

const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

function normalize(vector: Vec3): Vec3 {
  const length = Math.hypot(vector[0], vector[1], vector[2]) || 1;
  return [vector[0] / length, vector[1] / length, vector[2] / length];
}

const WORLD_UP: Vec3 = [0, 1, 0];
// 1600×1000 舞台扣掉頂部列後的長寬比；未指定 aspect 時用它驗證構圖。
const DEFAULT_ASPECT = 1.6;

// 棋盤四角投影到 NDC 後的包圍盒占比；純數學，不需要 Three.js 也能驗證鏡頭構圖。
export function cameraCoverage(
  space: BoardSpace,
  spec: CameraSpec,
  { fovDeg = CAMERA_LIMITS.fovDeg, aspect = DEFAULT_ASPECT }: CameraCoverageOptions = {}
): CameraCoverage {
  const fov = positive(fovDeg, CAMERA_LIMITS.fovDeg);
  const ratio = positive(aspect, DEFAULT_ASPECT);
  const tanV = Math.tan((fov * Math.PI) / 360);
  const tanH = tanV * ratio;
  const [cx, cy, cz] = cameraPosition(spec);
  const forward = normalize([spec.target[0] - cx, spec.target[1] - cy, spec.target[2] - cz]);
  const right = normalize(cross(forward, WORLD_UP));
  const up = cross(right, forward);
  const y = BOARD_SPACE_DEFAULTS.elevation;
  const corners: [number, number][] = [
    [-space.extent, -space.extent], [space.extent, -space.extent],
    [space.extent, space.extent], [-space.extent, space.extent],
  ];
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, z] of corners) {
    const v: Vec3 = [x - cx, y - cy, z - cz];
    const depth = v[0] * forward[0] + v[1] * forward[1] + v[2] * forward[2];
    if (depth <= 0.001) continue;
    const ndcX = (v[0] * right[0] + v[1] * right[1] + v[2] * right[2]) / (depth * tanH);
    const ndcY = (v[0] * up[0] + v[1] * up[1] + v[2] * up[2]) / (depth * tanV);
    minX = Math.min(minX, ndcX); maxX = Math.max(maxX, ndcX);
    minY = Math.min(minY, ndcY); maxY = Math.max(maxY, ndcY);
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minY)) return { width: 0, height: 0 };
  return {
    width: clamp((maxX - minX) / 2, 0, 1),
    height: clamp((maxY - minY) / 2, 0, 1),
  };
}

// 由「想要的畫面占比」反推相機距離：距離越遠占比越小，二分搜尋單調解。
export function fitCameraDistance(
  space: BoardSpace,
  pitch: number,
  { fovDeg = CAMERA_LIMITS.fovDeg, fillRatio = CAMERA_DEFAULTS.homeFillRatio, yaw = CAMERA_DEFAULTS.homeYaw, targetZ = 0 }: CameraCoverageOptions & { fillRatio?: number; yaw?: number; targetZ?: number } = {}
): number {
  const target = Number.isFinite(fillRatio) ? clamp(fillRatio, 0.05, 0.98) : CAMERA_DEFAULTS.homeFillRatio;
  const z = Number.isFinite(targetZ) ? targetZ : 0;
  let low = CAMERA_LIMITS.minDistance;
  let high = CAMERA_LIMITS.maxDistance;
  for (let i = 0; i < 28; i++) {
    const mid = (low + high) / 2;
    const coverage = cameraCoverage(space, { target: [0, 0, z], distance: mid, pitch, yaw }, { fovDeg });
    if (coverage.height > target) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

// 預設原視角（尚未跟隨任何代表物時）；玩家調過相機時，渲染層應保存自己的 CameraSpec，
// 跟隨結束後用 lerpCamera 回到該視角，而不是回到這個固定值。
export function homeCamera(space: BoardSpace): CameraSpec {
  const bounds = cameraBounds(space);
  const pitch = CAMERA_DEFAULTS.homePitch;
  return clampCamera({
    target: [0, 0, CAMERA_DEFAULTS.homeTargetZ],
    distance: fitCameraDistance(space, pitch, { targetZ: CAMERA_DEFAULTS.homeTargetZ }),
    pitch,
    yaw: CAMERA_DEFAULTS.homeYaw,
  }, bounds);
}

export interface FollowCameraOptions {
  /** 小於 1 代表推近；預設 1 只移動目標點，保留玩家距離。 */
  distanceScale?: number;
}

// 跟隨當前代表物：目標點移到該格，距離／俯仰／水平角沿用 base（預設原視角），
// 讓渲染層可傳入玩家調整過的視角，動畫結束後再過渡回 base。
export function followCamera(
  space: BoardSpace,
  tileIndex: number,
  base: CameraSpec = homeCamera(space),
  { distanceScale = 1 }: FollowCameraOptions = {}
): CameraSpec {
  const tile = space.byIndex[tileIndex];
  if (!tile) throw new Error(`tile ${tileIndex} is not on the board`);
  const from = clampCamera(base, cameraBounds(space));
  const scale = positive(distanceScale, 1);
  return clampCamera({
    ...from,
    target: [tile.position[0], from.target[1], tile.position[2]],
    distance: from.distance * scale,
  }, cameraBounds(space));
}

export interface CameraKeyframe {
  /** 0–1 的整段進度。 */
  at: number;
  camera: CameraSpec;
}

// 建立鏡頭三關鍵影格：低角度掠過水面 → 拉高 → 首頁四分三視角。
export function introKeyframes(space: BoardSpace): CameraKeyframe[] {
  const home = homeCamera(space);
  const bounds = cameraBounds(space);
  const start = clampCamera({
    target: [0, 0, 0],
    distance: CAMERA_DEFAULTS.introDistance,
    pitch: CAMERA_DEFAULTS.introPitch,
    yaw: home.yaw - CAMERA_DEFAULTS.introYawSwing,
  }, bounds);
  const rise = clampCamera({
    target: [0, 0, CAMERA_DEFAULTS.homeTargetZ * 0.5],
    distance: home.distance + (start.distance - home.distance) * 0.45,
    pitch: home.pitch - (home.pitch - start.pitch) * 0.55,
    yaw: home.yaw - CAMERA_DEFAULTS.introYawSwing * 0.33,
  }, bounds);
  return [
    { at: 0, camera: start },
    { at: 0.55, camera: rise },
    { at: 1, camera: home },
  ];
}

// 兩關鍵影格之間用 smoothstep（ease-in-out）取樣；t 越界夾到端點。
export function sampleCameraTrack(frames: CameraKeyframe[], t: number): CameraSpec {
  if (!Array.isArray(frames) || frames.length === 0) throw new Error("camera track needs at least one keyframe");
  const sorted = [...frames].sort((a, b) => a.at - b.at);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const progress = Number.isFinite(t) ? clamp(t, 0, 1) : 0;
  if (progress <= first.at) return first.camera;
  if (progress >= last.at) return last.camera;
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (progress > b.at) continue;
    const span = b.at - a.at;
    if (span <= 0) return b.camera;
    const k = (progress - a.at) / span;
    const eased = k * k * (3 - 2 * k);
    return lerpCamera(a.camera, b.camera, eased);
  }
  return last.camera;
}

// 建立鏡頭時間軸：0 → 1 線性，實際緩動由 sampleCameraTrack 的分段 smoothstep 提供。
export function introProgress(elapsedMs: number, durationMs: number = CAMERA_DEFAULTS.introDurationMs): number {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return 0;
  return clamp(elapsedMs / positive(durationMs, CAMERA_DEFAULTS.introDurationMs), 0, 1);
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
