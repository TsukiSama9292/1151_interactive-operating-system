// 3D 主場景 — Three.js 只在瀏覽器建立；無 canvas／WebGL 時回 null，遊戲改用 2D 棋盤。
// 場景只讀遊戲狀態，不修改規則；程序化幾何打底，CC0 GLTF 模型非同步替換，失敗保留替代物。
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { SSAOPass } from "three/examples/jsm/postprocessing/SSAOPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { DRACO_DECODER_PATH, assetUrl, getAsset } from "./assets";
import { arCharacterFor, arCharacterUrl } from "./ar-characters";
import { loadCharacterInto } from "./ar-character-loader";
import { isWebGLAvailable } from "./ar-scene";
import {
  adaptiveResolutionStep, createAdaptiveResolution, dynamicsPlanForQuality, envIntensityForQuality, isSoftwareRenderer,
  lodPlanForQuality, postFxForQuality, resolveQualityTier,
  type AdaptiveResolutionState, type DynamicsPlan, type LodPlan, type PostFxPlan, type QualityTier,
} from "./board-quality";
import { readCssColor, readCssColorString } from "./css-color";
import { PIECE_SPECS } from "./player-piece";
import { DICE_FACE_VALUES, diceFaceEuler } from "./board-animation";
import { tileArtFor } from "./tile-art";
import {
  LAND_SQUASH_MS, birdOrbit, birdWingPose, diceThrowPose, floatingBob, glowPulseOpacity, hash01, hopPose,
  isStepHop, particleDrift, steamPuffPose, vegetationSway, waterScroll,
} from "./board-motion";
import { config as gameConfig } from "./data";
import {
  CAMERA_DEFAULTS, CAMERA_LIMITS, cameraBounds, clampCamera, createBoardSpace, followCamera,
  homeCamera, introKeyframes, introProgress, lerpCamera, sampleCameraTrack, tileColorToken,
  type BoardSpace, type CameraKeyframe, type CameraSpec, type TileSpace,
} from "./board-space";
import {
  LOOKOUT_CENTER, POND_CENTER, foamBand, segmentsForQuality, surfaceKindAt, terrainGroupAt,
  terrainHeight, type IslandSurface, type TerrainGroup,
} from "./island-terrain";
import { generateDetailTexture, generateNormalTexture, type SurfaceTextureKind } from "./surface-textures";
import { modelAnchorFor, themeForTile, type TileModelTheme } from "./tile-models";
import type { GameContext, GameState, TileType } from "./types";

/** 格頂插畫 decal 佔格頂比例：接近全幅但避開倒角圓弧邊，透明圓角讓磚面色在四角透出。 */
export const TILE_DECAL_SCALE = 0.97;
/** decal 高出格頂的偏移（避免與磚頂面 z-fighting）。 */
export const TILE_DECAL_Y_OFFSET = 0.006;

/**
 * 單格 decal 放置規格（純函式，供場景建圖與測試共用）：
 * 尺寸依格面比例縮放、朝向沿用格位 rotationY（圖上方向朝棋盤中心，外側閱讀正立）、
 * 中心對齊格中心、高度由建圖端加磚高與 TILE_DECAL_Y_OFFSET。
 */
export function tileDecalPlacement(tile: TileSpace) {
  return {
    tileIndex: tile.index,
    width: tile.size[0] * TILE_DECAL_SCALE,
    height: tile.size[1] * TILE_DECAL_SCALE,
    rotationY: tile.rotationY,
    center: [tile.position[0], tile.position[2]] as [number, number],
  };
}

export function pieceOffsets(count: number): [number, number][] {
  if (count <= 1) return [[0, 0]];
  if (count === 2) return [[-0.23, 0], [0.23, 0]];
  if (count === 3) return [[-0.23, -0.19], [0.23, -0.19], [0, 0.23]];
  return [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]];
}

export interface LandmarkPart {
  /** manifest 的素材 id；程式不硬編檔案路徑。 */
  assetId: string;
  /** 正規化後的最大邊長（世界單位）；等比縮放，保持模型比例。 */
  fit: number;
  /** 貼地後相對地標原點的位移。 */
  offset: [number, number, number];
  rotationY?: number;
}

export interface IslandLandmark {
  kind: "datacenter" | "energy" | "library";
  label: string;
  position: [number, number, number];
  size: [number, number];
  parts: LandmarkPart[];
}

// 中央島的固定配置；位置是棋盤世界座標，與 20 格共用同一尺度。
export function islandLandmarks(): IslandLandmark[] {
  return [
    {
      kind: "datacenter", label: "資料中心", position: [-1.08, 0, 0.62], size: [1.25, 0.95],
      parts: [
        { assetId: "landmark-datacenter-hall", fit: 1.25, offset: [0, 0, 0], rotationY: -0.15 },
        { assetId: "landmark-datacenter-antenna", fit: 0.4, offset: [0.2, 1.0, -0.12] },
        { assetId: "landmark-datacenter-cooling", fit: 0.34, offset: [-0.62, 0, 0.42], rotationY: Math.PI / 2 },
      ],
    },
    {
      kind: "energy", label: "綠能", position: [1.06, 0, 0.62], size: [1.05, 0.95],
      parts: [
        { assetId: "landmark-solar-array", fit: 0.85, offset: [-0.08, 0, 0.1] },
        { assetId: "landmark-wind-turbine", fit: 1.0, offset: [0.5, 0, -0.4], rotationY: -Math.PI / 5 },
      ],
    },
    {
      kind: "library", label: "圖書館", position: [0, 0, -0.92], size: [1.4, 0.95],
      parts: [
        { assetId: "landmark-library", fit: 1.3, offset: [0, 0, 0] },
      ],
    },
  ];
}

export type AssetStatus = "loading" | "ready" | "fallback";

export interface AssetLoadState {
  status: AssetStatus;
  loaded: number;
  total: number;
  /** 載入失敗的素材 id；只要任何模型失敗，場景就保留程序化替代物。 */
  failed: string[];
}

// 島嶼構圖的視覺常數；世界單位與棋盤格同尺度（1 格 = 1）。
const ISLAND = Object.freeze({
  plazaRadius: 2.12,
  plazaTop: 0.075,
  landmarkY: 0.18,
  waterY: -0.3,
  waterRadius: 60,
});

interface ScatterPlacement {
  x: number;
  z: number;
  y?: number;
  scale: number;
  rotationY: number;
}

interface ScatterSpec {
  assetId: string;
  /** 模型正規化後的最大邊長。 */
  fit: number;
  placements: ScatterPlacement[];
  fallback: "tree" | "palm" | "bush" | "rock" | "floating-rock" | "mountain";
}

interface SingleSpec {
  assetId: string;
  fit: number;
  position: [number, number, number];
  rotationY: number;
  fallback: "dock" | "boat";
}

// 固定散佈：黃金角均勻繞島，不逐幀重算、也不依賴亂數，重載後構圖一致。
function ring(
  count: number,
  radius: number,
  {
    start = 0, spread = 0.24, scale = 1, y, clearSouth = 0,
  }: { start?: number; spread?: number; scale?: number; y?: number; clearSouth?: number } = {}
): ScatterPlacement[] {
  const golden = Math.PI * (3 - Math.sqrt(5));
  const placements: ScatterPlacement[] = [];
  for (let i = 0; i < count; i++) {
    const angle = start + i * golden;
    // 南側是預設鏡頭的前景；清出扇區，避免樹冠在畫面上蓋住 GO 與代表物。
    const normalized = Math.atan2(Math.sin(angle), Math.cos(angle));
    if (clearSouth > 0 && Math.abs(normalized) < clearSouth) continue;
    const r = radius + ((i % 3) - 1) * spread;
    placements.push({
      x: Math.sin(angle) * r,
      z: Math.cos(angle) * r,
      ...(y === undefined ? {} : { y }),
      scale: scale * (0.88 + ((i * 5) % 4) * 0.06),
      rotationY: angle + ((i % 5) * 0.7),
    });
  }
  return placements;
}

const SCATTER_SPECS: readonly ScatterSpec[] = [
  { assetId: "prop-tree-broadleaf", fit: 1.35, fallback: "tree", placements: ring(12, 4.28, { start: 0.45, spread: 0.2, clearSouth: 1.05 }) },
  { assetId: "prop-tree-palm", fit: 1.4, fallback: "palm", placements: ring(8, 5.02, { start: 1.3, spread: 0.16, scale: 0.95, clearSouth: 0.95 }) },
  { assetId: "prop-bush", fit: 0.5, fallback: "bush", placements: ring(14, 4.02, { start: 0.2, spread: 0.2 }) },
  { assetId: "prop-rock-a", fit: 0.55, fallback: "rock", placements: ring(6, 5.15, { start: 2.1, spread: 0.2 }) },
  { assetId: "prop-rock-b", fit: 0.7, fallback: "rock", placements: ring(5, 5.42, { start: 0.9, spread: 0.24 }) },
  {
    assetId: "prop-floating-rock", fit: 1.25, fallback: "floating-rock",
    placements: [
      { x: -6.4, z: -3.8, y: 1.5, scale: 1, rotationY: 0.4 },
      { x: 6.8, z: -4.8, y: 1.1, scale: 0.7, rotationY: 2.1 },
      { x: -7.2, z: 3.4, y: 1.9, scale: 0.55, rotationY: 4.2 },
    ],
  },
  {
    assetId: "prop-mountains", fit: 7.5, fallback: "mountain",
    placements: [
      { x: -14, z: -10, y: -0.4, scale: 1, rotationY: 0.3 },
      { x: 0, z: -17, y: -0.4, scale: 1.2, rotationY: 2.4 },
      { x: 13, z: -11, y: -0.4, scale: 0.9, rotationY: 4.0 },
      { x: -16, z: 2, y: -0.4, scale: 0.7, rotationY: 5.2 },
    ],
  },
];

const SINGLE_SPECS: readonly SingleSpec[] = [
  { assetId: "prop-dock", fit: 1.7, position: [0.35, -0.3, 5.75], rotationY: 0, fallback: "dock" },
  { assetId: "prop-boat", fit: 2.0, position: [-1.9, -0.1, 5.55], rotationY: 1.15, fallback: "boat" },
];

// 場景實際引用的模型素材；契約測試用它確認 manifest 沒有下載了卻沒用到的模型。
export const SCENE_MODEL_IDS: readonly string[] = Object.freeze([
  ...islandLandmarks().flatMap((landmark) => landmark.parts.map((part) => part.assetId)),
  ...SCATTER_SPECS.map((spec) => spec.assetId),
  ...SINGLE_SPECS.map((spec) => spec.assetId),
]);

interface BoardSceneOptions {
  width?: number;
  height?: number;
  reducedMotion?: boolean;
  /** 只有第一次載入舞台時播放建立鏡頭；切到相機 AR 再回來不重播。 */
  intro?: boolean;
  /** 材質環境反射強度依品質級調整；未給時依渲染器偵測（軟體渲染退 low，其餘 high）。 */
  quality?: QualityTier;
  /** 代表物單步跳躍時長（毫秒），與遊戲走格步距一致；未給時取 config.walkStepMs。 */
  walkStepMs?: number;
  /** 素材載入進度與結果；場景其餘功能不等素材，先以替代物完整可玩。 */
  onAssets?: (state: AssetLoadState) => void;
  /** AR 透明模式：畫布透明、無霧，讓相機畫面透出當現實底圖；3D 只畫棋盤與物件。 */
  transparent?: boolean;
}

export interface BoardSceneUpdate {
  players: Pick<GameState["players"][number], "id" | "name" | "position">[];
  turnIndex: number;
  /** 走路動畫中的臨時格位；只影響當前玩家。 */
  walkTile?: number | null;
  /** 走過的格位（依序亮起）；落點由當前玩家位置保持高亮。 */
  litTiles?: number[];
}

export interface BoardScene {
  boardSpace: BoardSpace;
  update(update: BoardSceneUpdate): void;
  /** durationMs 為骰子拋物線時長，與遊戲擲骰動畫一致；省略時沿用上次值或 config.diceRollMs。 */
  setDice(value: number, rolling: boolean, durationMs?: number): void;
  /** 跳過動畫時立即落定骰子與代表物（姿勢直接給最終狀態，與自然結束一致）。 */
  skipMotion(): void;
  resize(width: number, height: number): void;
  focusTile(index: number): void;
  followTile(index: number): void;
  restoreView(): void;
  skipIntro(): void;
  setReducedMotion(value: boolean): void;
  /** 依品質級調整所有 PBR 材質的環境反射強度；不影響格位文字與 HUD 對比。 */
  setEnvIntensity(value: number): void;
  /** 切換品質級：重建後製鏈與陰影設定並釋放舊資源；同級呼叫直接略過。undefined＝自動選級。 */
  setQuality(quality?: QualityTier): void;
  pickTile(clientX: number, clientY: number): number | null;
  /** AR 模式：true 時場景改由外部姿態（實體棋盤四角）驅動鏡頭，相機畫面當現實底圖；false 回 Orbit 單機模式。 */
  setArMode(enabled: boolean): void;
  /** AR 姿態更新（相機開啟且四角定位成功時由 Game 呼叫）。
   * worldPos 為棋盤座標系相機位置（世界單位）；rotation 為棋盤三軸在相機座標的列向量（r1,r2,r3），
   * focalPx 為影片像素焦距，videoSize/principalPoint/cameraBox 供畫布主點與 letterbox 換算。 */
  setArPose(
    worldPos: [number, number, number],
    lookAt: [number, number, number],
    rotation: { r1: [number, number, number]; r2: [number, number, number]; r3: [number, number, number] },
    opts: {
      focalPx?: number;
      videoWidth?: number;
      videoHeight?: number;
      principalPoint?: [number, number];
      canvasWidth?: number;
      canvasHeight?: number;
    }
  ): void;
  /** 上一幀的繪製統計（calls／triangles）與平滑 FPS，供 ?perf=1 開發 overlay 與預算量測。 */
  perfStats(): { calls: number; triangles: number; fps: number };
  render(): void;
  dispose(): void;
}

function meshMaterials(mesh: THREE.Mesh): THREE.Material[] {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material];
}

// 依最大邊長等比縮放、置中並把底部貼到 y=0；所有 GLTF 共用同一套正規化。
function normalizeModel(root: THREE.Object3D, fit: number): void {
  root.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const max = Math.max(size.x, size.y, size.z);
  if (max > 0) root.scale.multiplyScalar(fit / max);
  root.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(root);
  const center = box.getCenter(new THREE.Vector3());
  root.position.x -= center.x;
  root.position.z -= center.z;
  root.position.y -= box.min.y;
  root.updateMatrixWorld(true);
}

const UP = new THREE.Vector3(0, 1, 0);

// GLTF 匯入的網格預設不投影；統一開啟，讓模型與程序化替代物一樣有落地影子。
// 只開投影、不開接收：小模型在 2048 陰影圖下接收自體陰影會出現條紋雜訊。
function enableMeshShadows(root: THREE.Object3D): void {
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
  });
}

// 把同一個模型的所有子網格轉成 InstancedMesh：每個子網格一次 draw call，不是每個實例一次。
function instanceScatter(root: THREE.Object3D, placements: readonly ScatterPlacement[]): THREE.Group {
  root.updateMatrixWorld(true);
  const group = new THREE.Group();
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    const instanced = new THREE.InstancedMesh(mesh.geometry, mesh.material, placements.length);
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    placements.forEach((placement, index) => {
      position.set(placement.x, placement.y ?? Math.max(terrainHeight(placement.x, placement.z), -0.05), placement.z);
      quaternion.setFromAxisAngle(UP, placement.rotationY);
      scale.setScalar(placement.scale);
      // 實例矩陣 × 模型內部節點矩陣＝保留模型各部件相對位置與正規化縮放。
      matrix.compose(position, quaternion, scale).multiply(mesh.matrixWorld);
      instanced.setMatrixAt(index, matrix);
    });
    instanced.instanceMatrix.needsUpdate = true;
    instanced.computeBoundingSphere();
    instanced.castShadow = true;
    instanced.receiveShadow = true;
    group.add(instanced);
  });
  return group;
}

function labelTexture(text: string, {
  ink = readCssColorString("--c-text"),
  background = readCssColorString("--c-surface"),
  swatch,
}: { ink?: string; background?: string; swatch?: string } = {}) {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = ink;
    ctx.font = "700 44px 'Noto Sans TC', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const lines = text.split("\n").slice(0, 2);
    lines.forEach((line, i) => ctx.fillText(line.slice(0, 9), 128, 64 + (i - (lines.length - 1) / 2) * 46));
    // 底部型別色條：與格磚名牌同款視覺（地標標籤也走這裡，工單 09）。
    if (swatch) {
      ctx.fillStyle = swatch;
      ctx.fillRect(0, 116, 256, 12);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  } catch {
    return null;
  }
}

// 代表物頭頂編號徽章：玩家色圓底＋對比墨色數字，與 HUD 的 piece-dot 同一套配色。
// 掛在頭頂 billboard 而非貼在模型胸前，換成範例人物後不會被身體遮住，
// 白墨（玩家 4）也有玩家色圓底，壓在淺色棋盤或白名牌上依然清楚。
function playerBadgeTexture(text: string, background: string, ink: string) {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.beginPath();
    ctx.arc(64, 64, 54, 0, Math.PI * 2);
    ctx.fillStyle = background;
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = readCssColorString("--c-surface");
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.font = "800 76px 'Noto Sans TC', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 64, 68);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  } catch {
    return null;
  }
}

// 接觸陰影：徑向漸層貼片放在底座下方，補足 shadow map 對小物件的柔和度不足。
function contactShadowTexture() {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const gradient = ctx.createRadialGradient(64, 64, 6, 64, 64, 64);
    gradient.addColorStop(0, "rgba(0, 0, 0, 0.5)");
    gradient.addColorStop(0.55, "rgba(0, 0, 0, 0.24)");
    gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  } catch {
    return null;
  }
}

// 程序化雜訊共用：格點雜湊＋雙線性平滑插值（表面灰階與水面法線共用）。
function noiseHash(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function noiseLattice(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const top = noiseHash(ix, iy) * (1 - sx) + noiseHash(ix + 1, iy) * sx;
  const bottom = noiseHash(ix, iy + 1) * (1 - sx) + noiseHash(ix + 1, iy + 1) * sx;
  return top * (1 - sy) + bottom * sy;
}

// 程序化表面紋理：棋盤磚的 bumpMap 與 roughnessMap 共用，灰階、可重複、無外部檔案。
function surfaceNoiseTexture() {
  try {
    const size = 128;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const image = ctx.createImageData(size, size);
    const lattice = noiseLattice;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        // 兩個頻率疊加：低頻大面積不均＋高頻細微顆粒，避免規則棋盤感。
        const value = 0.78 + 0.14 * lattice(x / 16, y / 16) + 0.08 * lattice(x / 4, y / 4);
        const channel = Math.round(255 * Math.min(1, value));
        const offset = (y * size + x) * 4;
        image.data[offset] = channel;
        image.data[offset + 1] = channel;
        image.data[offset + 2] = channel;
        image.data[offset + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(2, 2);
    texture.colorSpace = THREE.NoColorSpace;
    return texture;
  } catch {
    return null;
  }
}

// 水面法線貼圖：雙頻雜訊高度場轉 tangent-space 法線（無外部檔案），兩層以不同 repeat 捲動。
function waterNormalTexture(size = 256) {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const heightAt = (x: number, y: number) =>
      noiseLattice(x / 24, y / 24) * 0.65 + noiseLattice(x / 7, y / 7) * 0.35;
    const image = ctx.createImageData(size, size);
    const strength = 2.2;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        // 中心差分取梯度；wrap 取樣讓貼圖可無縫平鋪捲動。
        const dx = (heightAt((x + 1) % size, y) - heightAt((x - 1 + size) % size, y)) * strength;
        const dy = (heightAt(x, (y + 1) % size) - heightAt(x, (y - 1 + size) % size)) * strength;
        const inv = 1 / Math.hypot(dx, dy, 1);
        const offset = (y * size + x) * 4;
        image.data[offset] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
        image.data[offset + 1] = Math.round((dy * inv * 0.5 + 0.5) * 255);
        image.data[offset + 2] = Math.round((inv * 0.5 + 0.5) * 255);
        image.data[offset + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.colorSpace = THREE.NoColorSpace;
    return texture;
  } catch {
    return null;
  }
}

// 骰子點數凹陷：每個 pip 由球面法線烘成 tangent-space normal map，搭配 albedo 點數使用。
function pipNormalTexture(value: number) {
  try {
    const size = 128;
    const radius = 13;
    const pips: Record<number, [number, number][]> = {
      1: [[64, 64]],
      2: [[32, 32], [96, 96]],
      3: [[32, 32], [64, 64], [96, 96]],
      4: [[32, 32], [96, 32], [32, 96], [96, 96]],
      5: [[32, 32], [96, 32], [64, 64], [32, 96], [96, 96]],
      6: [[32, 32], [96, 32], [32, 64], [96, 64], [32, 96], [96, 96]],
    };
    const centers = pips[value] ?? pips[1];
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const image = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let nx = 0;
        let ny = 0;
        let nz = 1;
        for (const [cx, cy] of centers) {
          const dx = (x - cx) / radius;
          const dy = (y - cy) / radius;
          const distance = Math.hypot(dx, dy);
          if (distance >= 1) continue;
          // 半球凹陷：中心法線朝上，越靠邊緣越外傾；canvas 的 y 向下，normal 的 y 要反向。
          nx = dx * 0.85;
          ny = -dy * 0.85;
          nz = Math.sqrt(Math.max(0, 1 - distance * distance));
        }
        const offset = (y * size + x) * 4;
        image.data[offset] = Math.round((nx * 0.5 + 0.5) * 255);
        image.data[offset + 1] = Math.round((ny * 0.5 + 0.5) * 255);
        image.data[offset + 2] = Math.round((nz * 0.5 + 0.5) * 255);
        image.data[offset + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.NoColorSpace;
    return texture;
  } catch {
    return null;
  }
}

function pipTexture(value: number) {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = readCssColorString("--c-paper");
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = readCssColorString("--c-accent-strong");
    const pips: Record<number, [number, number][]> = {
      1: [[64, 64]],
      2: [[32, 32], [96, 96]],
      3: [[32, 32], [64, 64], [96, 96]],
      4: [[32, 32], [96, 32], [32, 96], [96, 96]],
      5: [[32, 32], [96, 32], [64, 64], [32, 96], [96, 96]],
      6: [[32, 32], [96, 32], [32, 64], [96, 64], [32, 96], [96, 96]],
    };
    for (const [x, y] of pips[value] ?? pips[1]) {
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.fill();
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  } catch {
    return null;
  }
}

export function createBoardScene(
  canvas: HTMLCanvasElement | null,
  board: GameContext["board"],
  {
    width = 800, height = 600, reducedMotion = false, intro: playIntro = true,
    quality, walkStepMs = gameConfig.walkStepMs, onAssets, transparent = false,
  }: BoardSceneOptions = {}
): BoardScene | null {
  if (!canvas || !isWebGLAvailable()) return null;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: transparent, powerPreference: "high-performance" });
  } catch {
    return null;
  }
  const pixelRatioCap = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(pixelRatioCap);
  // 自適應解析度：持續掉幀才階梯下修 DPR，回升有冷卻與遲滯（見 board-quality）。
  let adaptiveState: AdaptiveResolutionState = createAdaptiveResolution(pixelRatioCap);
  let lastFrameNow: number | null = null;
  let fpsEma = 0;
  renderer.setSize(width, height, false);
  // 色調映射與輸出色彩空間統一由工單 15 的後製鏈（OutputPass）負責；low 直出時 renderer 本身套用同一設定。
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // 效能統計採整幀累計（含後製 pass）：關閉自動重置，改在 render() 起始手動 reset。
  renderer.info.autoReset = false;
  // 未指定品質級且偵測到軟體渲染器（無 GPU）時退到 low；明確指定仍強制該級。
  const rendererInfo = (() => {
    try {
      const gl = renderer.getContext();
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : null;
    } catch {
      return null;
    }
  })();
  const autoTier = (viewportWidth: number, viewportHeight: number): QualityTier => resolveQualityTier({
    webgl2: renderer.capabilities.isWebGL2,
    maxTextureSize: renderer.capabilities.maxTextureSize,
    deviceMemoryGb: (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? null,
    hardwareConcurrency: navigator.hardwareConcurrency ?? null,
    viewportWidth,
    viewportHeight,
    rendererInfo,
  });
  const resolvedTier: QualityTier = quality ?? autoTier(width, height);
  // 軟體渲染且未明確指定品質時跳過 HDRI：IBL 的逐像素環境採樣在軟體光柵下
  // 會把幀時間拉到秒級（實測約 1fps），改由燈光配置支撐畫面；明確指定品質不受影響。
  const skipEnvironment = quality === undefined && isSoftwareRenderer(rendererInfo);
  if (transparent) {
    // AR 疊合：清除色全透明、關霧（避免霧色蓋住現實畫面），棋盤之外的水面／天空不畫。
    renderer.setClearColor(0x000000, 0);
  }
  let plan: PostFxPlan = postFxForQuality(resolvedTier);
  let dynPlan: DynamicsPlan = dynamicsPlanForQuality(resolvedTier);
  let lodPlan: LodPlan = lodPlanForQuality(resolvedTier);
  renderer.shadowMap.enabled = plan.shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  // 霧色對齊天空漸層的地平線色；密度低，遠景拉出景深但不霧掉棋盤。AR 透明模式關霧（霧色會蓋住現實底圖）。
  if (!transparent) {
    scene.fog = new THREE.FogExp2(readCssColor("--c-water", 0xd9edf4), 0.012);
  }
  // 環境反射強度由品質級決定；HDRI 載入後寫入 scene.environment 立即生效。
  let envIntensity = envIntensityForQuality(resolvedTier);
  let viewWidth = width;
  let viewHeight = height;

  const camera = new THREE.PerspectiveCamera(CAMERA_LIMITS.fovDeg, width / Math.max(1, height), 0.1, 160);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = true;
  controls.screenSpacePanning = false;

  const space = createBoardSpace(board);
  const bounds = cameraBounds(space);
  controls.minDistance = bounds.minDistance;
  controls.maxDistance = bounds.maxDistance;
  controls.minPolarAngle = Math.PI / 2 - bounds.maxPitch;
  controls.maxPolarAngle = Math.PI / 2 - bounds.minPitch;

  scene.add(new THREE.HemisphereLight(readCssColor("--c-sky", 0xeaf3f7), readCssColor("--c-paper", 0xf7f2e7), 0.55));
  // 暖色主光投陰影；解析度依品質級（high 2048／medium 1024／low 關閉）。
  const sun = new THREE.DirectionalLight(0xffe0b3, 2.2);
  sun.position.set(7, 13, 9);
  sun.castShadow = plan.shadows;
  if (plan.shadowMapSize > 0) sun.shadow.mapSize.set(plan.shadowMapSize, plan.shadowMapSize);
  sun.shadow.camera.left = -7;
  sun.shadow.camera.right = 7;
  sun.shadow.camera.top = 7;
  sun.shadow.camera.bottom = -7;
  sun.shadow.bias = -0.0002;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);
  // 冷色輪廓光從背後拉邊緣，讓代表物與 GPU 在暗面仍有形體。
  const rim = new THREE.DirectionalLight(0xa8c8ff, 0.7);
  rim.position.set(-8, 5, -9);
  scene.add(rim);

  // ---------- 後製鏈（工單 15）----------
  // RenderPass → SSAO（high 半解析度）→ Bloom → OutputPass；low 直接 renderer.render。
  // EffectComposer.dispose 只釋放 render target，不釋放 passes，故逐個 dispose。
  let composer: EffectComposer | null = null;
  let bloomPass: UnrealBloomPass | null = null;
  let ssaoPass: SSAOPass | null = null;
  let outputPass: OutputPass | null = null;

  function disposeComposer() {
    bloomPass?.dispose();
    ssaoPass?.dispose();
    outputPass?.dispose();
    composer?.dispose();
    composer = null;
    bloomPass = null;
    ssaoPass = null;
    outputPass = null;
  }

  function buildComposer(next: PostFxPlan) {
    disposeComposer();
    if (!next.postFx) return;
    const created = new EffectComposer(renderer);
    // 直出畫布的 MSAA 在 composer 的 render target 上無效；改在 RT 上開 samples。
    created.renderTarget1.samples = 2;
    created.renderTarget2.samples = 2;
    created.addPass(new RenderPass(scene, camera));
    if (next.ssao) {
      // 半解析度＋16 樣本核心：軟體渲染（無 GPU）下也保留可用的互動回應，實機視覺差異有限。
      const ssao = new SSAOPass(
        scene, camera,
        Math.max(1, Math.floor(viewWidth / 2)), Math.max(1, Math.floor(viewHeight / 2)), 16
      );
      ssao.kernelRadius = 6;
      // composer.addPass 與 setSize 都會以全尺寸呼叫 setSize；包一層固定除二才是半解析度。
      const fullSize = ssao.setSize.bind(ssao);
      ssao.setSize = (nextWidth: number, nextHeight: number) =>
        fullSize(Math.max(1, Math.floor(nextWidth / 2)), Math.max(1, Math.floor(nextHeight / 2)));
      ssaoPass = ssao;
      created.addPass(ssao);
    }
    if (next.bloom) {
      // 低強度柔光：門檻在色調映射前的 HDR 線性值上判定，受光面普遍在 1.5–3 之間，
      // 故門檻 2.2 只讓高光反光發光（工單原訂 0.85 實測會整片泛白，見截圖驗收）。
      bloomPass = new UnrealBloomPass(new THREE.Vector2(viewWidth, viewHeight), 0.25, 0.45, 2.2);
      // Bloom 本質是模糊，半解析度渲染即可；composer 會以全尺寸呼叫 setSize，故包一層除二。
      const bloomFullSize = bloomPass.setSize.bind(bloomPass);
      bloomPass.setSize = (nextWidth: number, nextHeight: number) =>
        bloomFullSize(Math.max(1, Math.floor(nextWidth / 2)), Math.max(1, Math.floor(nextHeight / 2)));
      created.addPass(bloomPass);
    }
    outputPass = new OutputPass();
    created.addPass(outputPass);
    composer = created;
  }

  function drawScene() {
    if (composer) composer.render();
    else renderer.render(scene, camera);
  }

  buildComposer(plan);

  const disposable: { dispose(): void }[] = [];
  const tracked = new Set<{ dispose(): void }>();
  const track = <T extends { dispose(): void }>(item: T): T => {
    if (!tracked.has(item)) {
      tracked.add(item);
      disposable.push(item);
    }
    return item;
  };

  // 已載入或載入到一半的 GLTF：幾何、材質與貼圖都登記到同一個 dispose 清單。
  const trackObject = (root: THREE.Object3D) => {
    root.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      track(mesh.geometry);
      for (const material of meshMaterials(mesh)) {
        track(material);
        const standard = material as THREE.MeshStandardMaterial;
        // 模型在場景建立後才非同步載入，載入當下就套用目前的品質級反射強度。
        if (standard.isMeshStandardMaterial) standard.envMapIntensity = envIntensity;
        for (const value of Object.values(material as unknown as Record<string, unknown>)) {
          if (value && (value as THREE.Texture).isTexture) track(value as THREE.Texture);
        }
      }
    });
  };

  const disposeObjectNow = (root: THREE.Object3D) => {
    root.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      for (const material of meshMaterials(mesh)) {
        for (const value of Object.values(material as unknown as Record<string, unknown>)) {
          if (value && (value as THREE.Texture).isTexture) (value as THREE.Texture).dispose();
        }
        material.dispose();
      }
    });
  };

  // 所有吃環境光的材質共用同一個強度；文字標籤是 MeshBasicMaterial，不受影響。
  const applyEnvIntensity = () => {
    scene.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      for (const material of meshMaterials(mesh)) {
        const standard = material as THREE.MeshStandardMaterial;
        if (standard.isMeshStandardMaterial) standard.envMapIntensity = envIntensity;
      }
    });
  };

  // 天空漸層：反向球體以頂色（--c-sky）混地平線色（--c-water），與霧同色、不出現 HDRI 接縫。
  const skyMaterial = track(new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color(readCssColor("--c-sky", 0xeaf3f7)) },
      horizon: { value: new THREE.Color(readCssColor("--c-water", 0xd9edf4)) },
    },
    vertexShader: "varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: [
      "varying vec3 vDir;",
      "uniform vec3 top;",
      "uniform vec3 horizon;",
      "void main() {",
      "  float h = clamp(normalize(vDir).y * 0.5 + 0.5, 0.0, 1.0);",
      "  gl_FragColor = vec4(mix(horizon, top, smoothstep(0.42, 0.78, h)), 1.0);",
      // 直出（low tier）時套用與其他材質相同的色調映射與 sRGB 輸出，與霧色一致；
      // 經 composer 寫入線性 RT 時這兩段自動無作用，不會重複套用。
      "#include <tonemapping_fragment>",
      "#include <colorspace_fragment>",
      "}",
    ].join("\n"),
  }));
  const sky = new THREE.Mesh(track(new THREE.SphereGeometry(110, 32, 16)), skyMaterial);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  // AR 透明模式：天空球不畫（現實畫面透出）；水面／地形／建築等裝飾層改掛 arDecorGroup 一併隱藏。
  // arDecorGroup 在透明模式下直接不加入場景（group.visible=false 太晚，子物件 GLTF 載入後仍會更新矩陣）；
  // 非透明模式照常加入，行為與之前逐個 scene.add 等價。
  if (!transparent) scene.add(sky);
  const arDecorGroup = new THREE.Group();
  arDecorGroup.name = "ar-decor";
  arDecorGroup.visible = !transparent;
  scene.add(arDecorGroup);

  // 島嶼底座：水面 → 沙灘圓島 → 草地 → 中央石廣場；棋盤環踩在草地上。
  // 水面雙層捲動：法線層 A 與粗糙度層 B 以不同速度／方向捲動，環境反射由 scene.environment 提供。
  const waterNormal = waterNormalTexture();
  const waterNormalLayer = waterNormal?.clone() ?? null;
  if (waterNormal) {
    track(waterNormal);
    waterNormal.repeat.set(36, 36);
    if (waterNormalLayer) {
      track(waterNormalLayer);
      waterNormalLayer.repeat.set(20, 20);
      waterNormalLayer.needsUpdate = true;
    }
  }
  const water = new THREE.Mesh(
    track(new THREE.CylinderGeometry(ISLAND.waterRadius, ISLAND.waterRadius, 0.18, 72)),
    track(new THREE.MeshStandardMaterial({
      color: readCssColor("--c-ocean", 0xa9d6e2),
      roughness: 0.42,
      metalness: 0.08,
      ...(waterNormal ? { normalMap: waterNormal, normalScale: new THREE.Vector2(0.55, 0.55) } : {}),
      ...(waterNormalLayer ? { roughnessMap: waterNormalLayer } : {}),
    }))
  );
  water.position.y = ISLAND.waterY;
  water.receiveShadow = true;
  arDecorGroup.add(water);

  // 有機地形（工單 07）：程序化高度場網格，頂點色依表面分類（沙／草／岩／路／池塘），
  // 海岸不規則、沙丘與斷崖由 island-terrain 純函式定義；網格密度依品質級。
  const SURFACE_COLORS: Record<IslandSurface, number> = {
    plaza: readCssColor("--c-stone", 0xb6ae9e),
    path: readCssColor("--c-stone", 0xb6ae9e),
    grass: readCssColor("--c-grass", 0x79a85b),
    sand: readCssColor("--c-sand", 0xe8d8b4),
    rock: readCssColor("--c-stone", 0xb6ae9e),
    pond: readCssColor("--c-sand", 0xe8d8b4),
  };
  const terrainSegments = segmentsForQuality(resolvedTier);
  const terrainGeometry = track(new THREE.PlaneGeometry(13.5, 13.5, terrainSegments, terrainSegments));
  terrainGeometry.rotateX(-Math.PI / 2);
  {
    const positions = terrainGeometry.getAttribute("position");
    const colors = new Float32Array(positions.count * 3);
    const color = new THREE.Color();
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const z = positions.getZ(i);
      positions.setY(i, terrainHeight(x, z));
      // 岸線浪花帶轉近白，與水面接觸形成浪花線（工單 07）。
      color.setHex(foamBand(x, z) ? 0xf4fbfa : SURFACE_COLORS[surfaceKindAt(x, z)]);
      // 細微明暗變化避免大面積純色平面（確定性雜湊，不依賴亂數）。
      const shade = 0.94 + 0.1 * hash01(Math.round(x * 10) + 512, Math.round(z * 10) + 512);
      colors[i * 3] = color.r * shade;
      colors[i * 3 + 1] = color.g * shade;
      colors[i * 3 + 2] = color.b * shade;
    }
    terrainGeometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    terrainGeometry.computeVertexNormals();
  }
  // 依表面分三組套用程序化 PBR 貼圖（工單 08）：亮度細節與法線皆由純函式像素陣列產生，
  // 與頂點色相乘；沙地組在 CC0 沙貼圖載入後改用授權貼圖，其餘組維持程序化貼圖。
  function canvasTextureFrom(generated: { size: number; data: Uint8Array }, srgb: boolean): THREE.CanvasTexture | null {
    try {
      const canvasEl = document.createElement("canvas");
      canvasEl.width = generated.size;
      canvasEl.height = generated.size;
      const ctx = canvasEl.getContext("2d");
      if (!ctx) return null;
      const image = ctx.createImageData(generated.size, generated.size);
      image.data.set(generated.data);
      ctx.putImageData(image, 0, 0);
      const texture = new THREE.CanvasTexture(canvasEl);
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(6, 6);
      texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      texture.anisotropy = Math.min(lodPlan.textureAnisotropy, renderer.capabilities.getMaxAnisotropy());
      return track(texture);
    } catch {
      return null;
    }
  }
  const terrainGroupMaterials = {} as Record<TerrainGroup, THREE.MeshStandardMaterial>;
  const TERRAIN_GROUPS: readonly TerrainGroup[] = ["grass", "sand", "rock"];
  for (const groupName of TERRAIN_GROUPS) {
    const kind: SurfaceTextureKind = groupName;
    const detail = canvasTextureFrom(generateDetailTexture(kind), true);
    const normal = canvasTextureFrom(generateNormalTexture(kind), false);
    // roughnessMap 只吃線性資料：同圖複本改 NoColorSpace，不與 sRGB 的 map 共用色彩空間。
    const roughnessTex = detail ? track(detail.clone()) : null;
    if (roughnessTex) {
      roughnessTex.colorSpace = THREE.NoColorSpace;
      roughnessTex.needsUpdate = true;
    }
    terrainGroupMaterials[groupName] = track(new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: groupName === "rock" ? 0.95 : 0.9,
      metalness: 0,
      ...(detail ? { map: detail } : {}),
      ...(roughnessTex ? { roughnessMap: roughnessTex } : {}),
      ...(normal ? { normalMap: normal, normalScale: new THREE.Vector2(0.7, 0.7) } : {}),
    }));
  }
  // CC0 沙貼圖只套用到沙地組（見 loadSandTexture），名稱點明範圍。
  const sandTerrainMaterial = terrainGroupMaterials.sand;
  {
    const positions = terrainGeometry.getAttribute("position");
    const index = terrainGeometry.getIndex();
    const facesByGroup: Record<TerrainGroup, number[]> = { grass: [], sand: [], rock: [] };
    if (index) {
      for (let f = 0; f < index.count; f += 3) {
        let cx = 0;
        let cz = 0;
        for (let k = 0; k < 3; k++) {
          const vi = index.getX(f + k);
          cx += positions.getX(vi) / 3;
          cz += positions.getZ(vi) / 3;
        }
        facesByGroup[terrainGroupAt(cx, cz)].push(f);
      }
    }
    for (const groupName of TERRAIN_GROUPS) {
      const faces = facesByGroup[groupName];
      if (faces.length === 0) continue;
      const sub = track(new THREE.BufferGeometry());
      for (const name of ["position", "color", "normal", "uv"]) {
        const attr = terrainGeometry.getAttribute(name);
        if (attr) sub.setAttribute(name, attr);
      }
      const subIndex = new Uint32Array(faces.length * 3);
      faces.forEach((faceStart, fi) => {
        for (let k = 0; k < 3; k++) subIndex[fi * 3 + k] = index ? index.getX(faceStart + k) : faceStart + k;
      });
      sub.setIndex(new THREE.BufferAttribute(subIndex, 1));
      const part = new THREE.Mesh(sub, terrainGroupMaterials[groupName]);
      part.receiveShadow = true;
      arDecorGroup.add(part);
    }
  }

  // 小池塘水面：微下陷處的靜水面（材質與主水面同色系、較平滑）。
  const pond = new THREE.Mesh(
    track(new THREE.CircleGeometry(0.58, 28)),
    track(new THREE.MeshStandardMaterial({
      color: readCssColor("--c-ocean", 0xa9d6e2),
      roughness: 0.18,
      metalness: 0.05,
    }))
  );
  pond.rotation.x = -Math.PI / 2;
  pond.position.set(POND_CENTER[0], terrainHeight(POND_CENTER[0], POND_CENTER[1]) + 0.055, POND_CENTER[1]);
  pond.receiveShadow = true;
  arDecorGroup.add(pond);

  // 觀景平台：西北沙丘頂的木平台＋圍欄（程序化替代物常駐，不依賴外部模型）。
  const lookout = new THREE.Group();
  const lookoutY = terrainHeight(LOOKOUT_CENTER[0], LOOKOUT_CENTER[1]);
  const deck = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.55, 0.6, 0.1, 20)),
    track(new THREE.MeshStandardMaterial({ color: readCssColor("--c-bark", 0x7a5a3a), roughness: 0.9 }))
  );
  deck.position.y = 0.16;
  deck.castShadow = true;
  deck.receiveShadow = true;
  lookout.add(deck);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const post = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 6)),
      track(new THREE.MeshStandardMaterial({ color: readCssColor("--c-bark", 0x7a5a3a), roughness: 0.9 }))
    );
    post.position.set(Math.cos(a) * 0.52, 0.38, Math.sin(a) * 0.52);
    lookout.add(post);
  }
  lookout.position.set(LOOKOUT_CENTER[0], lookoutY, LOOKOUT_CENTER[1]);
  arDecorGroup.add(lookout);

  const plaza = new THREE.Mesh(
    track(new THREE.CylinderGeometry(ISLAND.plazaRadius, ISLAND.plazaRadius, 0.05, 40)),
    track(new THREE.MeshStandardMaterial({ color: readCssColor("--c-stone", 0xb6ae9e), roughness: 0.8 }))
  );
  plaza.position.y = ISLAND.plazaTop - 0.025;
  plaza.receiveShadow = true;
  arDecorGroup.add(plaza);

  // 棋盤磚：共享倒角幾何＋同型別共享材質；頂點色模擬側面 AO，粗糙度與 bump 是程序化貼圖。
  const TILE_HEIGHT = 0.3;
  const tileMeshes: THREE.Mesh[] = [];
  const rings = new Map<number, THREE.Mesh>();
  const tileGeometryCache = new Map<string, THREE.BufferGeometry>();
  const tileMaterials = new Map<string, THREE.MeshStandardMaterial>();
  const tileNoise = surfaceNoiseTexture();
  if (tileNoise) track(tileNoise);

  function shadeTileSides(geometry: THREE.BufferGeometry) {
    const normal = geometry.getAttribute("normal");
    const colors = new Float32Array(geometry.getAttribute("position").count * 3);
    for (let i = 0; i < normal.count; i++) {
      const up = Math.max(0, normal.getY(i));
      const down = Math.max(0, -normal.getY(i));
      // 頂面最亮、側面略暗、底面更暗；倒角處由法線連續過渡，不會出現硬邊。
      const shade = 0.8 + 0.2 * up - 0.18 * down;
      colors[i * 3] = shade;
      colors[i * 3 + 1] = shade;
      colors[i * 3 + 2] = shade;
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  }

  function tileGeometryFor(tile: TileSpace) {
    const key = `${tile.size[0]}:${tile.size[1]}`;
    const cached = tileGeometryCache.get(key);
    if (cached) return cached;
    const radius = Math.min(0.07, TILE_HEIGHT * 0.4, Math.min(tile.size[0], tile.size[1]) * 0.18);
    const geometry = track(new RoundedBoxGeometry(tile.size[0], TILE_HEIGHT, tile.size[1], 3, radius));
    shadeTileSides(geometry);
    tileGeometryCache.set(key, geometry);
    return geometry;
  }

  function tileMaterialFor(type: TileType) {
    const cached = tileMaterials.get(type);
    if (cached) return cached;
    const material = track(new THREE.MeshStandardMaterial({
      color: readCssColor(tileColorToken(type)),
      roughness: 0.62,
      metalness: 0.04,
      vertexColors: true,
      ...(tileNoise ? { bumpMap: tileNoise, bumpScale: 0.018, roughnessMap: tileNoise } : {}),
    }));
    material.envMapIntensity = envIntensity;
    tileMaterials.set(type, material);
    return material;
  }

  // 棋盤磚依型別合併：同型別格位共用一顆 mesh（省 14 calls；pickTile 以 faceIndex 反推格位）。
  interface TileRange {
    tileIndex: number;
    startFace: number;
    faceCount: number;
  }
  const tileGroupsByType = new Map<TileType, { geometries: THREE.BufferGeometry[]; ranges: TileRange[]; faceCursor: number }>();

  function addTile(tile: TileSpace) {
    const geometry = tileGeometryFor(tile).clone();
    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(tile.position[0], tile.position[1], tile.position[2]),
      new THREE.Quaternion().setFromAxisAngle(UP, tile.rotationY),
      new THREE.Vector3(1, 1, 1)
    );
    geometry.applyMatrix4(matrix);
    const faceCount = geometry.index
      ? geometry.index.count / 3
      : geometry.getAttribute("position").count / 3;
    let group = tileGroupsByType.get(tile.type);
    if (!group) {
      group = { geometries: [], ranges: [], faceCursor: 0 };
      tileGroupsByType.set(tile.type, group);
    }
    group.ranges.push({ tileIndex: tile.index, startFace: group.faceCursor, faceCount });
    group.faceCursor += faceCount;
    group.geometries.push(geometry);

    const top = tile.position[1] + TILE_HEIGHT / 2;
    // 格頂插畫在建磚迴圈外一次建立（見下方 tile decals），此處不逐格建 mesh。

    const ring = new THREE.Mesh(
      track(new THREE.TorusGeometry(tile.size[0] * 0.4, 0.055, 8, 32)),
      track(new THREE.MeshStandardMaterial({
        color: readCssColor("--c-gold", 0xb8823c),
        emissive: readCssColor("--c-gold", 0xb8823c),
        emissiveIntensity: 0.7,
      }))
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(tile.position[0], top + 0.045, tile.position[2]);
    ring.visible = false;
    scene.add(ring);
    rings.set(tile.index, ring);
  }
  space.tiles.forEach(addTile);

  // 依型別合併磚體：每種型別一顆 mesh，pickTile 以 faceIndex 對照 ranges 反推格位。
  for (const [type, group] of tileGroupsByType) {
    const mesh = new THREE.Mesh(
      track(mergeGeometries(group.geometries) ?? group.geometries[0]),
      tileMaterialFor(type)
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.tileRanges = group.ranges;
    scene.add(mesh);
    tileMeshes.push(mesh);
  }

  // 格頂插畫 decal：每格貼登記插畫（透明圓角），朝向依格位外側校正（圖上方向朝棋盤中心，
  // 從棋盤外側閱讀時文字正立）。載入失敗只隱藏該張，磚面色與主題模型照常，不白屏。
  const tileArtLoader = new THREE.TextureLoader();
  for (const tile of space.tiles) {
    const art = tileArtFor(tile.index);
    if (!art) continue;
    const placement = tileDecalPlacement(tile);
    const geometry = track(new THREE.PlaneGeometry(placement.width, placement.height));
    geometry.rotateX(-Math.PI / 2);
    geometry.rotateY(placement.rotationY);
    const top = tile.position[1] + TILE_HEIGHT / 2;
    geometry.translate(placement.center[0], top + TILE_DECAL_Y_OFFSET, placement.center[1]);
    const material = track(new THREE.MeshStandardMaterial({
      transparent: true,
      depthWrite: false,
      roughness: 0.62,
      metalness: 0.04,
    }));
    material.envMapIntensity = envIntensity;
    const decal = new THREE.Mesh(geometry, material);
    decal.renderOrder = 1;
    decal.receiveShadow = true;
    decal.visible = false; // 貼圖就緒前不顯示，避免白面閃爍。
    scene.add(decal);
    tileArtLoader.load(
      art.path,
      (texture) => {
        if (disposed) {
          texture.dispose();
          return;
        }
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        track(texture);
        material.map = texture;
        material.needsUpdate = true;
        decal.visible = true;
      },
      undefined,
      () => {
        console.warn(`格位插畫載入失敗，改用文字替代格面：格 ${tile.index}（${art.path}）`);
        const fallback = labelTexture(`${themeForTile(tile).icon} ${tile.name}`, {
          swatch: readCssColorString(tileColorToken(tile.type)),
        });
        if (fallback) {
          track(fallback);
          material.map = fallback;
          material.transparent = false;
          material.depthWrite = true;
          material.needsUpdate = true;
        }
        decal.visible = true;
      },
    );
  }

  // ---------- 格磚主題模型（工單 09）：13 款程序化微縮模型，集中在格位外側約六成 ----------
  const tileMotionParts: {
    rotor?: THREE.Object3D; floater?: THREE.Object3D; baseY: number; phase: number;
    flame?: THREE.Object3D; pulsing?: THREE.MeshStandardMaterial;
  }[] = [];
  // LOD 可見性清單（工單 12）：low 關閉次要散佈與格磚裝飾，setQuality 時一併切換。
  const minorScatterObjects: THREE.Object3D[] = [];
  const ornamentObjects: THREE.Object3D[] = [];
  const tileThemeMaterials = new Map<string, THREE.MeshStandardMaterial>();
  function tileThemeMaterial(type: TileType) {
    const cached = tileThemeMaterials.get(type);
    if (cached) return cached;
    const material = track(new THREE.MeshStandardMaterial({
      color: readCssColor(tileColorToken(type)),
      roughness: 0.45,
      metalness: 0.08,
    }));
    material.envMapIntensity = envIntensity;
    tileThemeMaterials.set(type, material);
    return material;
  }
  const tileLightMaterial = track(new THREE.MeshStandardMaterial({ color: readCssColor("--c-surface", 0xffffff), roughness: 0.5 }));

  function buildTileModel(theme: TileModelTheme, type: TileType): THREE.Group {
    const group = new THREE.Group();
    const h = theme.height;
    const accent = tileThemeMaterial(type);
    const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(track(geometry), material);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      group.add(mesh);
      return mesh;
    };
    const box = (w: number, hh: number, d: number, x: number, y: number, z: number, material: THREE.Material = accent) =>
      add(new THREE.BoxGeometry(w, hh, d), material, x, y, z);
    switch (theme.themeId) {
      case "go-arch": {
        box(0.09, h, 0.09, -0.22, h / 2, 0);
        box(0.09, h, 0.09, 0.22, h / 2, 0);
        box(0.62, 0.1, 0.12, 0, h - 0.05, 0, tileLightMaterial);
        break;
      }
      case "quiz-1": case "quiz-2": case "quiz-3": {
        // 三級題目碑：高低遞增，進階起加側翼碑、挑戰再加頂珠；頂點不超過標稱高度 h。
        box(0.3, h * 0.78, 0.16, 0, h * 0.39, 0, tileLightMaterial);
        const cap = add(new THREE.ConeGeometry(0.24, h * 0.24, 4), accent, 0, h * 0.88, 0);
        cap.rotation.y = Math.PI / 4;
        if (theme.themeId !== "quiz-1") {
          ornamentObjects.push(box(0.09, h * 0.5, 0.12, -0.24, h * 0.25, 0));
          ornamentObjects.push(box(0.09, h * 0.5, 0.12, 0.24, h * 0.25, 0));
        }
        if (theme.themeId === "quiz-3") ornamentObjects.push(add(new THREE.SphereGeometry(0.05, 12, 10), accent, 0, h - 0.04, 0));
        break;
      }
      case "chance-device": {
        box(0.3, 0.1, 0.22, 0, 0.05, 0);
        const card = box(0.26, h * 0.62, 0.04, 0, h * 0.55, 0, tileLightMaterial);
        card.rotation.x = -0.18;
        tileMotionParts.push({ floater: card, baseY: h * 0.55, phase: 0.7 });
        break;
      }
      case "fate-crystal": {
        add(new THREE.CylinderGeometry(0.11, 0.13, 0.1, 10), tileLightMaterial, 0, 0.05, 0);
        const crystal = add(new THREE.OctahedronGeometry(h * 0.3), accent, 0, h * 0.5, 0);
        crystal.scale.y = 1.5;
        tileMotionParts.push({ floater: crystal, baseY: h * 0.5, phase: 2.1 });
        break;
      }
      case "jail-bars": {
        for (let i = -1; i <= 1; i++) box(0.05, h * 0.85, 0.05, i * 0.16, h * 0.45, 0, tileLightMaterial);
        box(0.5, 0.07, 0.08, 0, h * 0.88, 0);
        box(0.5, 0.07, 0.08, 0, 0.1, 0);
        break;
      }
      case "event-energy-tower": {
        add(new THREE.CylinderGeometry(0.09, 0.13, h * 0.7, 12), accent, 0, h * 0.35, 0);
        const orb = add(new THREE.SphereGeometry(h * 0.18, 14, 12),
          track(new THREE.MeshStandardMaterial({ color: readCssColor("--c-gold", 0xb8823c), emissive: readCssColor("--c-gold", 0xb8823c), emissiveIntensity: 0.8, roughness: 0.3 })),
          0, h * 0.8, 0);
        tileMotionParts.push({ floater: orb, baseY: h * 0.8, phase: 1.3 });
        break;
      }
      case "event-gate": {
        box(0.08, h, 0.08, -0.2, h / 2, 0);
        box(0.08, h, 0.08, 0.2, h / 2, 0);
        box(0.56, 0.09, 0.1, 0, h - 0.06, 0);
        break;
      }
      case "event-turbine": {
        add(new THREE.CylinderGeometry(0.04, 0.05, h * 0.62, 10), tileLightMaterial, 0, h * 0.31, 0);
        const rotor = new THREE.Group();
        rotor.position.set(0, h * 0.6, 0.06);
        const bladeLen = h * 0.38;
        for (let i = 0; i < 3; i++) {
          const blade = new THREE.Mesh(track(new THREE.BoxGeometry(bladeLen, 0.05, 0.02)), accent);
          blade.position.x = bladeLen / 2;
          const pivot = new THREE.Group();
          pivot.rotation.z = (i * Math.PI * 2) / 3;
          pivot.add(blade);
          rotor.add(pivot);
        }
        rotor.traverse((n) => { if ((n as THREE.Mesh).isMesh) (n as THREE.Mesh).castShadow = true; });
        group.add(rotor);
        tileMotionParts.push({ rotor, baseY: 0, phase: 0 });
        break;
      }
      case "event-lock": {
        box(0.26, h * 0.55, 0.12, 0, h * 0.3, 0);
        add(new THREE.TorusGeometry(0.11, 0.03, 8, 18, Math.PI), tileLightMaterial, 0, h * 0.58, 0);
        // 警示鎖微光：正面小燈緩脈動（工單 11）。
        const lampMaterial = track(new THREE.MeshStandardMaterial({
          color: readCssColor("--c-danger", 0xb4432f), emissive: readCssColor("--c-danger", 0xb4432f), emissiveIntensity: 0.8, roughness: 0.4,
        }));
        add(new THREE.SphereGeometry(0.045, 10, 8), lampMaterial, 0, h * 0.38, 0.07);
        tileMotionParts.push({ baseY: 0, phase: 0.9, pulsing: lampMaterial });
        break;
      }
      case "event-gavel": {
        box(0.34, 0.07, 0.2, 0, 0.035, 0, tileLightMaterial);
        const handle = add(new THREE.CylinderGeometry(0.03, 0.03, h * 0.7, 8), tileLightMaterial, 0.02, h * 0.3, 0);
        handle.rotation.z = 0.5;
        const head = box(0.24, 0.09, 0.09, -0.14, h * 0.58, 0);
        head.rotation.z = 0.5;
        break;
      }
      case "event-rocket": {
        // 火箭微浮＋尾焰（工單 11）：本體浮動，尾焰錐隨時間抖動。
        const rocketBody = new THREE.Group();
        const bodyMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.09, 0.11, h * 0.55, 12)), tileLightMaterial);
        bodyMesh.position.y = h * 0.3;
        bodyMesh.castShadow = true;
        rocketBody.add(bodyMesh);
        const nose = new THREE.Mesh(track(new THREE.ConeGeometry(0.11, h * 0.3, 12)), accent);
        nose.position.y = h * 0.72;
        nose.castShadow = true;
        rocketBody.add(nose);
        for (let i = 0; i < 3; i++) {
          const a = (i * Math.PI * 2) / 3;
          const fin = new THREE.Mesh(track(new THREE.BoxGeometry(0.03, h * 0.22, 0.12)), accent);
          fin.position.set(Math.cos(a) * 0.13, h * 0.12, Math.sin(a) * 0.13);
          fin.rotation.y = -a;
          fin.castShadow = true;
          rocketBody.add(fin);
        }
        const flame = new THREE.Mesh(track(new THREE.ConeGeometry(0.07, h * 0.22, 10)),
          track(new THREE.MeshStandardMaterial({
            color: readCssColor("--c-gold", 0xb8823c), emissive: readCssColor("--c-gold", 0xb8823c), emissiveIntensity: 1.4, roughness: 0.4,
          })));
        flame.rotation.x = Math.PI;
        flame.position.y = h * 0.02;
        rocketBody.add(flame);
        group.add(rocketBody);
        tileMotionParts.push({ floater: rocketBody, baseY: 0, phase: 1.7, flame });
        break;
      }
      default: {
        box(0.2, h * 0.8, 0.2, 0, h * 0.4, 0);
        break;
      }
    }
    return group;
  }

  for (const tile of space.tiles) {
    const theme = themeForTile(tile);
    const model = buildTileModel(theme, tile.type);
    const [ax, ay, az] = modelAnchorFor(tile);
    model.position.set(ax, ay + TILE_HEIGHT / 2, az);
    model.rotation.y = tile.rotationY;
    scene.add(model);
  }
  for (const obj of ornamentObjects) obj.visible = lodPlan.tileOrnaments;

  // 中央島地標：先用輕量幾何打底；GLTF 載入成功後整組替換，失敗則保留替代物。
  const landmarkFallbacks = new Map<string, THREE.Group>();
  // 標籤每幀面向相機，從任何角度都維持可讀，也不會被自己的地標斜切。
  const landmarkLabels: THREE.Mesh[] = [];
  for (const landmark of islandLandmarks()) {
    const group = new THREE.Group();
    group.position.set(landmark.position[0], ISLAND.landmarkY, landmark.position[2]);
    const [w, d] = landmark.size;
    const baseColor = readCssColor("--c-surface", 0xffffff);
    if (landmark.kind === "datacenter") {
      const slab = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.5, d)), track(new THREE.MeshStandardMaterial({ color: readCssColor("--c-accent", 0x2f6f8f), roughness: 0.5 })));
      slab.position.y = 0.25;
      slab.castShadow = true;
      group.add(slab);
      for (let i = 0; i < 3; i++) {
        const tower = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.7 + i * 0.16, 0.22)), track(new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.4 })));
        tower.position.set(-0.32 + i * 0.32, 0.55 + i * 0.08, 0);
        tower.castShadow = true;
        group.add(tower);
        // 指示燈（工單 11）：塔身前緣小燈錯相脈動，替代物模式才有（GLTF 載入後隨替代物隱藏）。
        const lampMaterial = track(new THREE.MeshStandardMaterial({
          color: readCssColor("--c-success", 0x2e7d54), emissive: readCssColor("--c-success", 0x2e7d54), emissiveIntensity: 0.9, roughness: 0.4,
        }));
        const lamp = new THREE.Mesh(track(new THREE.SphereGeometry(0.035, 8, 8)), lampMaterial);
        lamp.position.set(-0.32 + i * 0.32, 0.62 + i * 0.08, 0.13);
        group.add(lamp);
        tileMotionParts.push({ baseY: 0, phase: i * 1.1, pulsing: lampMaterial });
      }
    } else if (landmark.kind === "energy") {
      const ground = new THREE.Mesh(track(new THREE.CylinderGeometry(w / 2, w / 2, 0.16, 24)), track(new THREE.MeshStandardMaterial({ color: readCssColor("--c-success", 0x2e7d54), roughness: 0.7 })));
      ground.position.y = 0.08;
      group.add(ground);
      const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.06, 1.05, 12)), track(new THREE.MeshStandardMaterial({ color: baseColor })));
      pole.position.y = 0.68;
      pole.castShadow = true;
      group.add(pole);
      for (let i = 0; i < 3; i++) {
        const blade = new THREE.Mesh(track(new THREE.BoxGeometry(0.5, 0.06, 0.12)), track(new THREE.MeshStandardMaterial({ color: readCssColor("--c-accent-strong", 0x1f3a5f) })));
        blade.position.y = 1.2;
        blade.rotation.y = (i * Math.PI * 2) / 3;
        blade.translateX(0.25);
        group.add(blade);
      }
    } else {
      const hall = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.55, d)), track(new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.55 })));
      hall.position.y = 0.28;
      hall.castShadow = true;
      group.add(hall);
      for (let i = 0; i < 4; i++) {
        const column = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.055, 0.5, 10)), track(new THREE.MeshStandardMaterial({ color: readCssColor("--c-paper", 0xf7f2e7) })));
        column.position.set(-w / 2 + 0.15 + i * ((w - 0.3) / 3), 0.3, d / 2 + 0.02);
        group.add(column);
      }
      const roof = new THREE.Mesh(track(new THREE.ConeGeometry(w * 0.62, 0.32, 4)), track(new THREE.MeshStandardMaterial({ color: readCssColor("--c-accent", 0x2f6f8f) })));
      roof.position.y = 0.72;
      roof.rotation.y = Math.PI / 4;
      group.add(roof);
    }
    const landmarkLabelTexture = labelTexture(landmark.label, { swatch: readCssColorString("--c-accent") });
    if (landmarkLabelTexture) track(landmarkLabelTexture);
    const label = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.9, 0.23)),
      track(new THREE.MeshBasicMaterial({
        map: landmarkLabelTexture ?? undefined, transparent: true, toneMapped: false,
      }))
    );
    // 標籤不屬於替代物：模型載入後仍要保留，讓三座地標一眼可辨。
    // 綠能標籤往鏡頭方向推一點，避免投影落在後方圖書館立面上。
    label.position.set(
      landmark.position[0],
      ISLAND.landmarkY + (landmark.kind === "library" ? 1.95 : landmark.kind === "energy" ? 1.55 : 1.28),
      landmark.position[2] + (landmark.kind === "energy" ? 1.3 : 0)
    );
    arDecorGroup.add(label);
    landmarkLabels.push(label);
    arDecorGroup.add(group);
    landmarkFallbacks.set(landmark.kind, group);

    // 石質基座：讓地標有落地重量，也統一三座地標的視覺高度。
    const plinth = new THREE.Mesh(
      track(new THREE.BoxGeometry(landmark.size[0] * 1.18, 0.12, landmark.size[1] * 1.18)),
      track(new THREE.MeshStandardMaterial({ color: readCssColor("--c-stone", 0xb6ae9e), roughness: 0.8 }))
    );
    plinth.position.set(landmark.position[0], ISLAND.landmarkY - 0.06, landmark.position[2]);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    arDecorGroup.add(plinth);
  }

  // ---------- CC0 素材管線（工單 13）----------
  // 場景先完整可玩，GLTF 在背景載入；任何模型失敗都只是保留替代物，不影響遊戲。
  const manager = new THREE.LoadingManager();
  const gltfLoader = new GLTFLoader(manager);
  const dracoLoader = new DRACOLoader(manager);
  dracoLoader.setDecoderPath(DRACO_DECODER_PATH);
  gltfLoader.setDRACOLoader(dracoLoader);
  const textureLoader = new THREE.TextureLoader(manager);

  const SAND_TEXTURES: readonly [string, "map" | "normalMap" | "roughnessMap"][] = [
    ["tex-sand-diffuse", "map"],
    ["tex-sand-normal", "normalMap"],
    ["tex-sand-roughness", "roughnessMap"],
  ];
  const ENV_ASSET_ID = "env-sunrise-hdri";
  const TOTAL_ASSETS =
    islandLandmarks().reduce((count, landmark) => count + landmark.parts.length, 0) +
    SCATTER_SPECS.length + SINGLE_SPECS.length + SAND_TEXTURES.length + 1;

  let disposed = false;
  let loadedAssets = 0;
  let assetDone = false;
  const failedAssets: string[] = [];

  function assetStatus(): AssetStatus {
    if (!assetDone) return "loading";
    return failedAssets.some((id) => {
      try {
        return getAsset(id).kind === "model";
      } catch {
        return true;
      }
    }) ? "fallback" : "ready";
  }

  function reportAssets() {
    if (disposed || !onAssets) return;
    onAssets({ status: assetStatus(), loaded: loadedAssets, total: TOTAL_ASSETS, failed: [...failedAssets] });
  }

  function settleAsset() {
    if (disposed) return;
    loadedAssets += 1;
    if (loadedAssets >= TOTAL_ASSETS) assetDone = true;
    reportAssets();
  }

  function failAsset(id: string, reason: unknown) {
    failedAssets.push(id);
    console.warn(`[3D 素材] ${id} 載入失敗，保留程序化替代物。`, reason);
  }

  async function loadLandmark(landmark: IslandLandmark) {
    const roots: THREE.Object3D[] = [];
    let failed = false;
    for (const part of landmark.parts) {
      try {
        const gltf = await gltfLoader.loadAsync(assetUrl(part.assetId));
        if (disposed) {
          disposeObjectNow(gltf.scene);
          return;
        }
        gltf.scene.rotation.y = part.rotationY ?? 0;
        normalizeModel(gltf.scene, part.fit);
        enableMeshShadows(gltf.scene);
        gltf.scene.position.set(...part.offset);
        trackObject(gltf.scene);
        roots.push(gltf.scene);
      } catch (error) {
        failed = true;
        failAsset(part.assetId, error);
      } finally {
        settleAsset();
      }
    }
    if (disposed) return;
    if (failed) {
      // 任一部件失敗就不替換，避免出現半座模型；已載入的部件等 dispose 一起釋放。
      return;
    }
    const group = new THREE.Group();
    group.position.set(landmark.position[0], ISLAND.landmarkY, landmark.position[2]);
    for (const root of roots) group.add(root);
    arDecorGroup.add(group);
    const fallback = landmarkFallbacks.get(landmark.kind);
    if (fallback) fallback.visible = false;
  }

  // 重複物件用 InstancedMesh：每個子網格一次 draw call，不是每個實例一次。
  function addInstancedPart(
    group: THREE.Group,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    placements: readonly ScatterPlacement[]
  ) {
    const mesh = new THREE.InstancedMesh(track(geometry), track(material), placements.length);
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    placements.forEach((placement, index) => {
      position.set(placement.x, placement.y ?? Math.max(terrainHeight(placement.x, placement.z), -0.05), placement.z);
      quaternion.setFromAxisAngle(UP, placement.rotationY);
      scale.setScalar(placement.scale);
      matrix.compose(position, quaternion, scale);
      mesh.setMatrixAt(index, matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  function buildScatterFallback(spec: ScatterSpec): THREE.Group {
    const group = new THREE.Group();
    const bark = new THREE.MeshStandardMaterial({ color: readCssColor("--c-bark", 0x7a5a3a), roughness: 0.9 });
    const leaf = new THREE.MeshStandardMaterial({ color: readCssColor("--c-grass", 0x79a85b), roughness: 0.85 });
    const stone = new THREE.MeshStandardMaterial({ color: readCssColor("--c-stone", 0xb6ae9e), roughness: 0.9 });
    const mountain = new THREE.MeshStandardMaterial({ color: readCssColor("--c-mountain", 0x7c8a95), roughness: 0.95 });
    switch (spec.fallback) {
      case "tree":
        addInstancedPart(group, new THREE.CylinderGeometry(0.06, 0.09, 0.62, 7).translate(0, 0.31, 0), bark, spec.placements);
        addInstancedPart(group, new THREE.ConeGeometry(0.38, 0.95, 9).translate(0, 0.98, 0), leaf, spec.placements);
        break;
      case "palm":
        addInstancedPart(group, new THREE.CylinderGeometry(0.05, 0.08, 1.02, 7).translate(0, 0.51, 0), bark, spec.placements);
        addInstancedPart(group, new THREE.SphereGeometry(0.36, 8, 6).scale(1, 0.55, 1).translate(0, 1.08, 0), leaf, spec.placements);
        break;
      case "bush":
        addInstancedPart(group, new THREE.IcosahedronGeometry(0.32, 0).scale(1, 0.85, 1).translate(0, 0.24, 0), leaf, spec.placements);
        break;
      case "rock":
        addInstancedPart(group, new THREE.DodecahedronGeometry(0.34, 0).scale(1, 0.75, 0.9).translate(0, 0.22, 0), stone, spec.placements);
        break;
      case "floating-rock":
        addInstancedPart(group, new THREE.DodecahedronGeometry(0.62, 0).scale(1, 0.8, 1), stone, spec.placements);
        break;
      case "mountain":
        addInstancedPart(group, new THREE.ConeGeometry(2.4, 4.2, 7).translate(0, 2.1, 0), mountain, spec.placements);
        break;
    }
    return group;
  }

  // 環境動態登記表：樹木／棕櫚擺動、浮島上下浮動；每幀依 motionTime 重組實例矩陣（數量少、成本低）。
  interface MotionEntry {
    group: THREE.Object3D;
    mesh: THREE.InstancedMesh;
    bases: { position: THREE.Vector3; quaternion: THREE.Quaternion; scale: THREE.Vector3 }[];
    kind: "sway" | "bob";
    phaseBase: number;
  }
  const motionEntries: MotionEntry[] = [];
  function registerMotion(group: THREE.Object3D, kind: "sway" | "bob") {
    group.traverse((node) => {
      const mesh = node as THREE.InstancedMesh;
      if (!mesh.isInstancedMesh) return;
      const bases: MotionEntry["bases"] = [];
      const matrix = new THREE.Matrix4();
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        const position = new THREE.Vector3();
        const quaternion = new THREE.Quaternion();
        const scale = new THREE.Vector3();
        matrix.decompose(position, quaternion, scale);
        bases.push({ position, quaternion, scale });
      }
      motionEntries.push({ group, mesh, bases, kind, phaseBase: motionEntries.length * 1.37 });
    });
  }

  const scatterFallbacks = new Map<string, THREE.Group>();
  for (const spec of SCATTER_SPECS) {
    const group = buildScatterFallback(spec);
    arDecorGroup.add(group);
    scatterFallbacks.set(spec.assetId, group);
    if (spec.fallback === "tree" || spec.fallback === "palm") registerMotion(group, "sway");
    if (spec.fallback === "floating-rock") registerMotion(group, "bob");
    if (spec.fallback === "bush" || spec.fallback === "rock") {
      minorScatterObjects.push(group);
      group.visible = lodPlan.minorScatter;
    }
  }

  const singleFallbacks = new Map<string, THREE.Group>();
  // 小船浮沉：fallback 與 GLTF 載入後都登記，逐幀套 floatingBob（工單 11）。
  const bobbingSingles: { obj: THREE.Object3D; baseY: number; phase: number }[] = [];
  for (const spec of SINGLE_SPECS) {
    const group = new THREE.Group();
    group.position.set(...spec.position);
    group.rotation.y = spec.rotationY;
    if (spec.fallback === "dock") {
      const deck = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.15, 0.1, 3.1)),
        track(new THREE.MeshStandardMaterial({ color: readCssColor("--c-bark", 0x7a5a3a), roughness: 0.85 }))
      );
      deck.position.y = 0.28;
      deck.castShadow = true;
      group.add(deck);
      for (const z of [-1.35, 1.35]) {
        const post = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.07, 0.07, 0.9, 8)),
          track(new THREE.MeshStandardMaterial({ color: readCssColor("--c-bark", 0x7a5a3a), roughness: 0.9 }))
        );
        post.position.set(0, -0.15, z);
        group.add(post);
      }
    } else {
      const hull = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.62, 0.26, 1.55)),
        track(new THREE.MeshStandardMaterial({ color: readCssColor("--c-danger", 0xb4432f), roughness: 0.7 }))
      );
      hull.position.y = 0.1;
      hull.castShadow = true;
      group.add(hull);
    }
    arDecorGroup.add(group);
    singleFallbacks.set(spec.assetId, group);
    if (spec.fallback === "boat") bobbingSingles.push({ obj: group, baseY: spec.position[1], phase: 1.2 });
  }

  // 塵埃與螢火共用單一 Points（一個 draw call）：位置逐幀由 board-motion 的確定性漂移給出。
  interface ParticleDef {
    base: [number, number, number];
    seed: number;
    firefly: boolean;
  }
  const particleDefs: ParticleDef[] = [];
  for (let i = 0; i < 150; i++) {
    const angle = hash01(i + 1, 3) * Math.PI * 2;
    const radius = 3 + hash01(i + 1, 5) * 6.5;
    particleDefs.push({
      base: [Math.cos(angle) * radius, 0.25 + hash01(i + 1, 7) * 2.3, Math.sin(angle) * radius],
      seed: i + 1,
      firefly: false,
    });
  }
  for (let i = 0; i < 45; i++) {
    const angle = hash01(1001 + i, 13) * Math.PI * 2;
    const radius = 3.5 + hash01(1001 + i, 17) * 7.5;
    particleDefs.push({
      base: [Math.cos(angle) * radius, 0.6 + hash01(1001 + i, 19) * 2.6, Math.sin(angle) * radius],
      seed: 1001 + i,
      firefly: true,
    });
  }
  // 粒子顏色取自設計 token（塵埃金、螢火草綠），以線性值寫入 vertex colors。
  const dustColor = new THREE.Color(readCssColor("--c-gold", 0xb8823c)).multiplyScalar(0.85);
  const fireflyColor = new THREE.Color(readCssColor("--c-grass", 0x79a85b)).multiplyScalar(1.7);
  const particlePositions = new Float32Array(particleDefs.length * 3);
  const particleColors = new Float32Array(particleDefs.length * 3);
  const particleGeometry = track(new THREE.BufferGeometry());
  particleGeometry.setAttribute("position", new THREE.BufferAttribute(particlePositions, 3));
  particleGeometry.setAttribute("color", new THREE.BufferAttribute(particleColors, 3));
  const particles = new THREE.Points(
    particleGeometry,
    track(new THREE.PointsMaterial({
      size: 0.11,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    }))
  );
  particles.frustumCulled = false;
  arDecorGroup.add(particles);

  // 遠景鳥群（工單 11）：身體＋雙翼＋尾羽各一組 InstancedMesh（3 群 × 6 隻），
  // 逐幀依 birdOrbit 組合身體矩陣、依 birdWingPose 拍翅／滑翔；不再用四邊錐剪影。
  const BIRDS_PER_FLOCK = 6;
  const BIRD_COUNT = 3 * BIRDS_PER_FLOCK;
  const birdBodyGeometry = track(new THREE.SphereGeometry(0.3, 10, 8));
  birdBodyGeometry.scale(0.55, 0.42, 1.5);
  const birdWingGeometry = track(new THREE.BoxGeometry(1.05, 0.035, 0.32));
  birdWingGeometry.translate(0.55, 0, 0); // 樞軸在肩部，拍翅以旋轉帶動翼尖。
  const birdTailGeometry = track(new THREE.BoxGeometry(0.36, 0.03, 0.3));
  birdTailGeometry.translate(0, 0, -0.48);
  const birdMaterial = track(new THREE.MeshStandardMaterial({
    color: readCssColor("--c-surface", 0xffffff), roughness: 0.85, metalness: 0, side: THREE.DoubleSide,
  }));
  birdMaterial.envMapIntensity = envIntensity * 0.5;
  const birdBodyMesh = track(new THREE.InstancedMesh(birdBodyGeometry, birdMaterial, BIRD_COUNT));
  const birdWingRMesh = track(new THREE.InstancedMesh(birdWingGeometry, birdMaterial, BIRD_COUNT));
  const birdWingLMesh = track(new THREE.InstancedMesh(birdWingGeometry, birdMaterial, BIRD_COUNT));
  const birdTailMesh = track(new THREE.InstancedMesh(birdTailGeometry, birdMaterial, BIRD_COUNT));
  for (const mesh of [birdBodyMesh, birdWingRMesh, birdWingLMesh, birdTailMesh]) {
    mesh.frustumCulled = false;
    arDecorGroup.add(mesh);
  }

  // 雲朵：3–4 球合併的低平雲，沿外圍緩漂（工單 11）；減少動態時隱藏。
  const cloudMaterial = track(new THREE.MeshStandardMaterial({
    color: readCssColor("--c-surface", 0xffffff), roughness: 1, metalness: 0, transparent: true, opacity: 0.85,
  }));
  interface CloudDef { group: THREE.Group; base: [number, number, number]; seed: number }
  const clouds: CloudDef[] = [];
  for (let i = 0; i < 5; i++) {
    const group = new THREE.Group();
    const puffs = 3 + (i % 2);
    const puffGeometries: THREE.BufferGeometry[] = [];
    for (let p = 0; p < puffs; p++) {
      const puffGeo = track(new THREE.SphereGeometry(0.9 + hash01(i * 7 + p, 31) * 0.7, 12, 10));
      puffGeo.scale(1, 0.55, 1);
      puffGeo.translate(p * 1.1 - puffs * 0.5, hash01(i * 3 + p, 37) * 0.3, hash01(i * 5 + p, 41) * 0.7 - 0.35);
      puffGeometries.push(puffGeo);
    }
    // 每朵雲合併為單一 Mesh（一朵一 draw call，工單 11 低 draw call）。
    const cloudMesh = new THREE.Mesh(track(mergeGeometries(puffGeometries) ?? puffGeometries[0]), cloudMaterial);
    group.add(cloudMesh);
    const angle = i * 1.37 + 0.4;
    const radius = 17 + (i % 3) * 3;
    const base: [number, number, number] = [Math.cos(angle) * radius, 6.5 + (i % 3) * 1.4, Math.sin(angle) * radius];
    group.position.set(...base);
    arDecorGroup.add(group);
    clouds.push({ group, base, seed: 200 + i });
  }

  // 資料中心蒸氣（工單 11）：冷卻塔位上升膨脹的蒸氣球，low 畫質關閉。
  const STEAM_COUNT = 10;
  const steamMesh = track(new THREE.InstancedMesh(
    track(new THREE.SphereGeometry(0.18, 10, 8)),
    track(new THREE.MeshStandardMaterial({
      color: readCssColor("--c-surface", 0xffffff), roughness: 1, transparent: true, opacity: 0.5, depthWrite: false,
    })),
    STEAM_COUNT
  ));
  steamMesh.frustumCulled = false;
  arDecorGroup.add(steamMesh);
  // 蒸氣出口由地標配置推導（資料中心位置＋冷卻部件偏移），避免兩處常數漂移。
  const datacenterSpec = islandLandmarks().find((l) => l.kind === "datacenter")!;
  const coolingPart = datacenterSpec.parts.find((p) => p.assetId === "landmark-datacenter-cooling")!;
  const STEAM_BASE: readonly [number, number, number] = [
    datacenterSpec.position[0] + coolingPart.offset[0],
    ISLAND.landmarkY + 0.55,
    datacenterSpec.position[2] + coolingPart.offset[2],
  ];

  // 小船浮沉清單在 birds 區段後方登記使用（宣告提前於 SINGLE fallback 迴圈，見該處）。

  async function loadScatter(spec: ScatterSpec) {
    try {
      const gltf = await gltfLoader.loadAsync(assetUrl(spec.assetId));
      if (disposed) {
        disposeObjectNow(gltf.scene);
        return;
      }
      normalizeModel(gltf.scene, spec.fit);
      enableMeshShadows(gltf.scene);
      trackObject(gltf.scene);
      const scatterGroup = instanceScatter(gltf.scene, spec.placements);
      arDecorGroup.add(scatterGroup);
      if (spec.fallback === "tree" || spec.fallback === "palm") registerMotion(scatterGroup, "sway");
      if (spec.fallback === "floating-rock") registerMotion(scatterGroup, "bob");
      if (spec.fallback === "bush" || spec.fallback === "rock") {
        minorScatterObjects.push(scatterGroup);
        scatterGroup.visible = lodPlan.minorScatter;
      }
      const fallback = scatterFallbacks.get(spec.assetId);
      if (fallback) {
        fallback.visible = false;
        // GLTF 已接手：fallback 退出 LOD 清單，避免切畫質時「復活」與模型重疊（工單 12）。
        const fi = minorScatterObjects.indexOf(fallback);
        if (fi >= 0) minorScatterObjects.splice(fi, 1);
      }
    } catch (error) {
      failAsset(spec.assetId, error);
    } finally {
      settleAsset();
    }
  }

  async function loadSingle(spec: SingleSpec) {
    try {
      const gltf = await gltfLoader.loadAsync(assetUrl(spec.assetId));
      if (disposed) {
        disposeObjectNow(gltf.scene);
        return;
      }
      gltf.scene.rotation.y = spec.rotationY;
      normalizeModel(gltf.scene, spec.fit);
      enableMeshShadows(gltf.scene);
      gltf.scene.position.set(...spec.position);
      trackObject(gltf.scene);
      arDecorGroup.add(gltf.scene);
      if (spec.fallback === "boat") bobbingSingles.push({ obj: gltf.scene, baseY: spec.position[1], phase: 1.2 });
      const fallback = singleFallbacks.get(spec.assetId);
      if (fallback) fallback.visible = false;
    } catch (error) {
      failAsset(spec.assetId, error);
    } finally {
      settleAsset();
    }
  }

  function loadSandTexture(id: string, slot: "map" | "normalMap" | "roughnessMap") {
    textureLoader.loadAsync(assetUrl(id)).then((texture) => {
      if (disposed) {
        texture.dispose();
        return;
      }
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(3, 3);
      texture.colorSpace = slot === "map" ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      track(texture);
      // CC0 diffuse 不覆寫程序化亮度 map：沙地頂點色已是 token 沙色，再乘米色 diffuse 會雙重染色；
      // 改用 CC0 法線／粗糙度（線性貼圖不受染色影響），diffuse 僅登記為已載入素材。
      if (slot === "normalMap") {
        sandTerrainMaterial.normalMap = texture;
        sandTerrainMaterial.normalScale.set(0.6, 0.6);
        sandTerrainMaterial.needsUpdate = true;
      } else if (slot === "roughnessMap") {
        sandTerrainMaterial.roughnessMap = texture;
        sandTerrainMaterial.needsUpdate = true;
      }
    }).catch((error) => failAsset(id, error)).finally(settleAsset);
  }

  // HDRI 只作 IBL 環境光：經 PMREM 轉成 scene.environment，背景仍是天空漸層球（無接縫）。
  // 載入失敗只保留燈光配置，不列入「模型 fallback」狀態，遊戲照常完整可玩。
  // PMREM 轉換延到瀏覽器閒置：它在主執行緒同步執行，軟體渲染下可能阻塞數秒，
  // 若在走格動畫期間執行會吞掉操作；延遲期間場景由燈光配置完整可玩。
  let envRenderTarget: THREE.WebGLRenderTarget | null = null;
  let envLoadStarted = false;
  let envSettled = false;
  function settleEnvironment() {
    if (envSettled) return;
    envSettled = true;
    settleAsset();
  }
  function startEnvironmentLoad() {
    if (envLoadStarted) return;
    envLoadStarted = true;
    new HDRLoader(manager).loadAsync(assetUrl(ENV_ASSET_ID)).then((texture) => {
      const convert = () => {
        const pmrem = new THREE.PMREMGenerator(renderer);
        if (disposed) {
          texture.dispose();
          pmrem.dispose();
          settleEnvironment();
          return;
        }
        const converted = pmrem.fromEquirectangular(texture);
        if (envRenderTarget) envRenderTarget.dispose();
        envRenderTarget = converted;
        scene.environment = converted.texture;
        applyEnvIntensity();
        texture.dispose();
        pmrem.dispose();
        settleEnvironment();
      };
      if (typeof window.requestIdleCallback === "function") {
        window.requestIdleCallback(convert, { timeout: 2500 });
      } else {
        setTimeout(convert, 0);
      }
    }).catch((error) => {
      failAsset(ENV_ASSET_ID, error);
      settleEnvironment();
    });
  }
  function loadEnvironment() {
    // 軟體渲染自動降級時先略過（settleEnvironment 計數一次）；日後切到高/中畫質再補載。
    if (skipEnvironment) {
      settleEnvironment();
      return;
    }
    startEnvironmentLoad();
  }

  applyEnvIntensity();
  reportAssets();
  loadEnvironment();
  for (const landmark of islandLandmarks()) void loadLandmark(landmark);
  for (const spec of SCATTER_SPECS) void loadScatter(spec);
  for (const spec of SINGLE_SPECS) void loadSingle(spec);
  for (const [id, slot] of SAND_TEXTURES) loadSandTexture(id, slot);

  // 代表物：四色方塊＋頂面編號＋不同底座形狀，與列印素材同一份規格。
  interface PieceEntry {
    group: THREE.Group;
    base: THREE.Mesh;
    /** 上次落點格位；undefined 表示尚未放置。 */
    tile?: number;
    /** 跳躍動畫：世界座標起迄與起始時刻。 */
    hop?: { fromX: number; fromZ: number; toX: number; toZ: number; started: number };
  }
  const pieceMeshes = new Map<string, PieceEntry>();
  // 底座高 0.04（中心 y=0），模型腳底貼在頂面 y=0.02；頭頂徽章與模型最高點留 0.14。
  const PIECE_SEAT_Y = 0.02;
  const BADGE_GAP = 0.14;
  const EXPLORER_TOP_Y = 0.78 + 0.045; // 天線球頂：球心 0.78＋半徑 0.045
  const baseGeometries: Record<string, THREE.BufferGeometry> = {
    square: track(new THREE.CylinderGeometry(0.27, 0.27, 0.04, 4)),
    circle: track(new THREE.CylinderGeometry(0.27, 0.27, 0.04, 24)),
    hex: track(new THREE.CylinderGeometry(0.27, 0.27, 0.04, 6)),
    diamond: track(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 4)),
  };

  // 代表物：迷你探險員（見下方建構）；底座下方再加徑向接觸陰影。
  const badgeGeometry = track(new THREE.PlaneGeometry(0.24, 0.24));
  const shadowTexture = contactShadowTexture();
  if (shadowTexture) track(shadowTexture);
  const shadowGeometry = track(new THREE.PlaneGeometry(0.64, 0.64));

  // 探險員共用幾何與中性材質（四位同形狀，僅玩家色與頭飾不同）。
  const explorerTorsoGeometry = track(new RoundedBoxGeometry(0.34, 0.3, 0.26, 3, 0.06));
  const explorerArmGeometry = track(new THREE.CylinderGeometry(0.045, 0.05, 0.24, 10));
  const explorerHeadGeometry = track(new THREE.SphereGeometry(0.16, 20, 16));
  const explorerVisorGeometry = track(new THREE.BoxGeometry(0.2, 0.07, 0.05));
  const explorerAntennaGeometry = track(new THREE.CylinderGeometry(0.015, 0.015, 0.16, 8));
  const explorerAntennaBallGeometry = track(new THREE.SphereGeometry(0.045, 12, 10));
  const explorerDomeGeometry = track(new THREE.SphereGeometry(0.17, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2));
  const explorerHatGeometry = track(new THREE.ConeGeometry(0.18, 0.24, 16));
  const explorerGemGeometry = track(new THREE.OctahedronGeometry(0.09));
  const explorerHeadMaterial = track(new THREE.MeshStandardMaterial({
    color: readCssColor("--c-paper", 0xf7f2e7), roughness: 0.35, metalness: 0.05,
  }));
  const explorerVisorMaterial = track(new THREE.MeshStandardMaterial({
    color: readCssColor("--c-accent-strong", 0x1f3a5f), roughness: 0.15, metalness: 0.3,
  }));
  const explorerGoldMaterial = track(new THREE.MeshStandardMaterial({
    color: readCssColor("--c-gold", 0xb8823c), emissive: readCssColor("--c-gold", 0xb8823c), emissiveIntensity: 0.9, roughness: 0.3,
  }));
  const pieceBadges: THREE.Mesh[] = [];

  // 範例人物（AR_quartet.zip）：每位玩家專屬 3D 角色，路徑取自 src/data/ar-characters.json；
  // 模型隨 repo 存在但不在 CC0 assets manifest，缺檔或載入失敗時默默沿用程序化探險員。
  const characterHooks = {
    loadAsync: (url: string) => gltfLoader.loadAsync(url),
    isDisposed: () => disposed,
    dispose: disposeObjectNow,
    normalize: normalizeModel,
    enableShadows: enableMeshShadows,
    track: trackObject,
    seatY: PIECE_SEAT_Y,
    badgeGap: BADGE_GAP,
  };

  for (const spec of PIECE_SPECS) {
    const group = new THREE.Group();
    const color = readCssColor(spec.colorToken);
    const base = new THREE.Mesh(baseGeometries[spec.baseShape], track(new THREE.MeshStandardMaterial({
      color, roughness: 0.5, metalness: 0.05,
    })));
    base.rotation.y = spec.baseShape === "diamond" ? Math.PI / 4 : 0;
    base.castShadow = true;
    group.add(base);

    if (shadowTexture) {
      const shadow = new THREE.Mesh(shadowGeometry, track(new THREE.MeshBasicMaterial({
        map: shadowTexture, transparent: true, depthWrite: false, toneMapped: false,
      })));
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = -0.019;
      group.add(shadow);
    }

    // 迷你 AI 探險員（工單 10）：軀幹（玩家色釉面）＋頭＋面罩＋依號碼分頭飾；
    // 底座保留玩家色與大號碼；AR 標記仍走 ar-scene，不在此渲染機器人。
    // 共用幾何與中性材質在迴圈外建立（explorerShared*），玩家迴圈只建玩家色材質。
    // 放入範例人物後此組隱藏，作為缺檔時的程序化替代物。
    const explorer = new THREE.Group();
    const suitMaterial = track(new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.22,
      metalness: 0.04,
      clearcoat: 1,
      clearcoatRoughness: 0.16,
    }));
    suitMaterial.envMapIntensity = envIntensity;
    const torso = new THREE.Mesh(explorerTorsoGeometry, suitMaterial);
    torso.position.y = 0.19;
    torso.castShadow = true;
    explorer.add(torso);
    for (const side of [-1, 1] as const) {
      const arm = new THREE.Mesh(explorerArmGeometry, suitMaterial);
      arm.position.set(side * 0.21, 0.2, 0);
      arm.rotation.z = side * -0.35;
      arm.castShadow = true;
      explorer.add(arm);
    }
    const head = new THREE.Mesh(explorerHeadGeometry, explorerHeadMaterial);
    head.position.y = 0.48;
    head.castShadow = true;
    explorer.add(head);
    const visor = new THREE.Mesh(explorerVisorGeometry, explorerVisorMaterial);
    visor.position.set(0, 0.49, 0.13);
    visor.castShadow = true;
    explorer.add(visor);
    switch (spec.headgear) {
      case "antenna": {
        const rod = new THREE.Mesh(explorerAntennaGeometry, explorerHeadMaterial);
        rod.position.y = 0.68;
        rod.castShadow = true;
        explorer.add(rod);
        const ball = new THREE.Mesh(explorerAntennaBallGeometry, explorerGoldMaterial);
        ball.position.y = 0.78;
        ball.castShadow = true;
        explorer.add(ball);
        break;
      }
      case "dome": {
        const dome = new THREE.Mesh(explorerDomeGeometry, suitMaterial);
        dome.position.y = 0.52;
        dome.castShadow = true;
        explorer.add(dome);
        break;
      }
      case "cone-hat": {
        const hat = new THREE.Mesh(explorerHatGeometry, suitMaterial);
        hat.position.y = 0.68;
        hat.castShadow = true;
        explorer.add(hat);
        break;
      }
      case "crystal": {
        const gem = new THREE.Mesh(explorerGemGeometry,
          track(new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.5, roughness: 0.2 })));
        gem.position.y = 0.68;
        gem.scale.y = 1.5;
        gem.castShadow = true;
        explorer.add(gem);
        break;
      }
    }
    group.add(explorer);

    let badge: THREE.Mesh | null = null;
    const texture = playerBadgeTexture(
      String(spec.number), readCssColorString(spec.colorToken), readCssColorString(spec.inkToken)
    );
    if (texture) {
      track(texture);
      badge = new THREE.Mesh(badgeGeometry, track(new THREE.MeshBasicMaterial({
        map: texture, transparent: true, depthWrite: false, toneMapped: false,
      })));
      // 頭頂號碼徽章：render 時複製鏡頭朝向（billboard），任何視角都讀得到玩家編號。
      badge.position.set(0, EXPLORER_TOP_Y + BADGE_GAP, 0);
      group.add(badge);
      pieceBadges.push(badge);
    }

    const character = arCharacterFor(spec.index);
    if (character) {
      void loadCharacterInto(
        characterHooks, character, arCharacterUrl(character), explorer, group, badge
      );
    }

    group.visible = false;
    scene.add(group);
    pieceMeshes.set(spec.index.toString(), { group, base });
  }

  // 3D 骰子：象牙白圓角立方體，點數以 albedo＋normal map 呈現凹陷；翻滾只是旋轉。
  const DICE_FACES = DICE_FACE_VALUES;
  const diceFaceTextures = DICE_FACES.map((value) => {
    const texture = pipTexture(value);
    if (texture) track(texture);
    return texture;
  });
  const diceNormalTextures = DICE_FACES.map((value) => {
    const texture = pipNormalTexture(value);
    if (texture) track(texture);
    return texture;
  });
  const diceMesh = new THREE.Mesh(
    track(new RoundedBoxGeometry(0.66, 0.66, 0.66, 3, 0.08)),
    diceFaceTextures.map((texture, index) => {
      const material = track(new THREE.MeshPhysicalMaterial({
        map: texture ?? undefined,
        normalMap: diceNormalTextures[index] ?? undefined,
        color: texture ? 0xffffff : readCssColor("--c-paper", 0xf7f2e7),
        roughness: 0.32,
        metalness: 0.02,
        clearcoat: 0.5,
        clearcoatRoughness: 0.25,
      }));
      material.envMapIntensity = envIntensity;
      return material;
    })
  );
  const DICE_REST: readonly [number, number, number] = [0, 1.05, 2.35];
  const DICE_REST_SCALE = 0.82;
  diceMesh.position.set(...DICE_REST);
  diceMesh.scale.setScalar(DICE_REST_SCALE);
  diceMesh.castShadow = true;
  scene.add(diceMesh);

  // 落地粉塵：透明環在骰底擴散淡出，由落地時刻起算、不依賴外部狀態。
  const puff = new THREE.Mesh(
    track(new THREE.RingGeometry(0.16, 0.3, 24)),
    track(new THREE.MeshBasicMaterial({
      color: readCssColor("--c-paper", 0xf7f2e7), transparent: true, opacity: 0, depthWrite: false,
    }))
  );
  puff.rotation.x = -Math.PI / 2;
  puff.position.set(DICE_REST[0], 0.72, DICE_REST[2]);
  puff.visible = false;
  scene.add(puff);
  let puffStartedAt: number | null = null;

  // 拋物線動畫獨立於 rolling 旗標：rolling 結束（開始走格）後仍播完落地擠壓再靜止；
  // 跳過／手動選格由呼叫端經 skipMotion() 直接落定，不在此旗標路徑處理。
  let diceAnim: { started: number; duration: number; value: number } | null = null;
  let diceDuration = gameConfig.diceRollMs;
  let diceValue = 1;

  function applyDiceRest(value: number, clearPuff = true) {
    diceAnim = null;
    if (clearPuff) {
      puffStartedAt = null;
      puff.visible = false;
    }
    diceMesh.position.set(...DICE_REST);
    diceMesh.rotation.set(...diceFaceEuler(value));
    diceMesh.scale.setScalar(DICE_REST_SCALE);
  }

  function setDice(value: number, rolling: boolean, durationMs?: number) {
    if (Number.isInteger(value) && value >= 1 && value <= 6) diceValue = value;
    if (durationMs !== undefined && Number.isFinite(durationMs) && durationMs > 0) diceDuration = durationMs;
    if (rolling) {
      if (!diceAnim) diceAnim = { started: performance.now(), duration: diceDuration, value: diceValue };
      return;
    }
    // 同一擲骰的收尾呼叫：讓拋物線自然落地；不同點數或無動畫時直接給最終面（跳過／初次）。
    if (diceAnim && diceAnim.value === diceValue) return;
    applyDiceRest(diceValue);
  }
  setDice(1, false);

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let reduced = reducedMotion;
  let goal: { from: CameraSpec; to: CameraSpec; started: number; duration: number } | null = null;
  let savedView: CameraSpec | null = null;
  const home = homeCamera(space);
  const introFrames: CameraKeyframe[] = introKeyframes(space);
  let intro: { started: number; duration: number } | null = null;
  // AR 模式：開啟時鏡頭改由實體棋盤姿態驅動（setArPose），Orbit 停用；關閉時恢復單機視角。
  let arMode = false;
  let arPose: {
    pos: [number, number, number];
    look: [number, number, number];
    rotation: { r1: [number, number, number]; r2: [number, number, number]; r3: [number, number, number] };
    focalPx?: number;
    videoWidth?: number;
    videoHeight?: number;
    principalPoint?: [number, number];
    canvasWidth?: number;
    canvasHeight?: number;
  } | null = null;

  function cameraSpec(): CameraSpec {
    const target = controls.target;
    const offset = camera.position.clone().sub(target);
    const distance = Math.max(0.001, offset.length());
    return {
      target: [target.x, target.y, target.z],
      distance,
      pitch: Math.asin(THREE.MathUtils.clamp(offset.y / distance, -1, 1)),
      yaw: Math.atan2(offset.x, offset.z),
    };
  }

  function applyCamera(spec: CameraSpec) {
    const clamped = clampCamera(spec, bounds);
    const cp = Math.cos(clamped.pitch);
    camera.position.set(
      clamped.target[0] + clamped.distance * cp * Math.sin(clamped.yaw),
      clamped.target[1] + clamped.distance * Math.sin(clamped.pitch),
      clamped.target[2] + clamped.distance * cp * Math.cos(clamped.yaw)
    );
    controls.target.set(clamped.target[0], clamped.target[1], clamped.target[2]);
    camera.lookAt(controls.target);
    controls.update();
  }

  // 所有相機轉場共用：記下起點、目標與時長，render 逐幀用 lerpCamera 取樣。
  function flyTo(target: CameraSpec, durationMs: number) {
    const to = clampCamera(target, bounds);
    if (reduced) {
      applyCamera(to);
      return;
    }
    goal = { from: clampCamera(cameraSpec(), bounds), to, started: performance.now(), duration: durationMs };
  }

  function finishIntro() {
    intro = null;
    goal = null;
    controls.enabled = true;
    applyCamera(home);
  }

  // 建立鏡頭：低角度水面起場，2 秒後定位；減少動態或已播過時直接定位。
  if (reduced || !playIntro) {
    applyCamera(home);
  } else {
    applyCamera(introFrames[0].camera);
    controls.enabled = false;
    intro = { started: performance.now(), duration: CAMERA_DEFAULTS.introDurationMs };
  }

  function tileCenter(index: number): [number, number] {
    const tile = space.byIndex[index];
    return tile ? [tile.position[0], tile.position[2]] : [0, 0];
  }

  // 光暈脈動的亮起順序與落點：render() 逐幀依此套用脈動透明度。
  let litOrder = new Map<number, number>();
  let landingTile: number | null = null;

  function update({ players, turnIndex, walkTile = null, litTiles = [] }: BoardSceneUpdate) {
    const groups = new Map<number, typeof players>();
    players.forEach((player, index) => {
      const tile = index === turnIndex && walkTile !== null ? walkTile : player.position;
      const list = groups.get(tile) ?? [];
      list.push(player);
      groups.set(tile, list);
    });
    for (const [tileIndex, members] of groups) {
      const offsets = pieceOffsets(members.length);
      const [tx, tz] = tileCenter(tileIndex);
      members.forEach((player, i) => {
        const index = players.findIndex((item) => item.id === player.id);
        const mesh = pieceMeshes.get(index.toString());
        if (!mesh) return;
        mesh.group.visible = true;
        const targetX = tx + offsets[i][0];
        const targetZ = tz + offsets[i][1];
        // 走格單步才跳躍（與步距同步）；換回合／多格跳躍直接瞬移，跳過由 skipMotion() 在本效果後落定。
        const stepHop = !reduced && mesh.tile !== undefined && isStepHop(mesh.tile, tileIndex, space.tiles.length);
        if (stepHop) {
          mesh.hop = {
            fromX: mesh.group.position.x,
            fromZ: mesh.group.position.z,
            toX: targetX,
            toZ: targetZ,
            started: performance.now(),
          };
        } else {
          mesh.hop = undefined;
          mesh.group.scale.setScalar(arMode ? 1.6 : 1);
        }
        mesh.group.position.set(targetX, arMode ? 0.55 : 0.35, targetZ);
        // AR 俯拍時人物放大多一點並墊高底座，讓頭部/身體不被底座與徽章遮住（單機斜視角維持原尺寸）。
        mesh.group.scale.setScalar(arMode ? 1.6 : 1);
        mesh.tile = tileIndex;
        mesh.group.userData.playerId = player.id;
      });
    }
    for (const [key, mesh] of pieceMeshes) {
      const index = Number(key);
      if (index >= players.length) mesh.group.visible = false;
    }
    const current = players[turnIndex];
    landingTile = current ? (walkTile ?? current.position) : null;
    litOrder = new Map(litTiles.map((tile, order) => [tile, order]));
    if (landingTile !== null && !litOrder.has(landingTile)) {
      litOrder.set(landingTile, litTiles.length);
    }
    for (const [index, ring] of rings) {
      const order = litOrder.get(index);
      ring.visible = order !== undefined;
      const isLanding = index === landingTile;
      ring.scale.setScalar(isLanding ? 1.1 : 0.92);
      const material = ring.material as THREE.MeshStandardMaterial;
      material.opacity = isLanding ? 1 : 0.65;
      material.transparent = !isLanding;
    }
  }

  // 檢視格位只移動目標點，保留玩家目前的距離／俯仰／水平角。
  function focusTile(index: number) {
    const tile = space.byIndex[index];
    if (!tile) return;
    if (intro) finishIntro();
    const base = savedView ?? clampCamera(cameraSpec(), bounds);
    savedView ??= base;
    flyTo(followCamera(space, index, base), CAMERA_DEFAULTS.focusDurationMs);
  }

  // 擲骰後推近當前代表物；走路期間每次換格都重新取樣，結算後再 restoreView 回焦。
  function followTile(index: number) {
    const tile = space.byIndex[index];
    if (!tile) return;
    if (intro) finishIntro();
    const base = savedView ?? clampCamera(cameraSpec(), bounds);
    savedView ??= base;
    flyTo(followCamera(space, index, base, { distanceScale: CAMERA_DEFAULTS.followDistanceScale }), CAMERA_DEFAULTS.followDurationMs);
  }

  function restoreView() {
    const target = savedView;
    savedView = null;
    if (!target) return;
    flyTo(target, CAMERA_DEFAULTS.restoreDurationMs);
  }

  // ---- 環境動態時間軸：所有裝飾動態共用 motionTime；減少動態時凍結並還原基本姿勢。 ----
  let motionTime = 0;
  let lastMotionNow: number | null = null;
  let motionRestored = false;
  const tmpMatrix = new THREE.Matrix4();
  const tmpPos = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpRoll = new THREE.Quaternion();
  const tmpScale = new THREE.Vector3();
  const Z_AXIS = new THREE.Vector3(0, 0, 1);

  function composeEntryMatrix(entry: MotionEntry, index: number, tMs: number) {
    const base = entry.bases[index];
    if (entry.kind === "bob") {
      tmpPos.copy(base.position);
      tmpPos.y += floatingBob(tMs, entry.phaseBase + index * 1.7);
      tmpQuat.copy(base.quaternion);
    } else {
      tmpPos.copy(base.position);
      tmpRoll.setFromAxisAngle(Z_AXIS, vegetationSway(tMs, entry.phaseBase + index * 0.9));
      tmpQuat.copy(base.quaternion).multiply(tmpRoll);
    }
    tmpMatrix.compose(tmpPos, tmpQuat, base.scale);
    entry.mesh.setMatrixAt(index, tmpMatrix);
  }

  function restoreMotionBases() {
    for (const entry of motionEntries) {
      entry.bases.forEach((base, index) => {
        tmpMatrix.compose(base.position, base.quaternion, base.scale);
        entry.mesh.setMatrixAt(index, tmpMatrix);
      });
      entry.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  function updateParticles(tMs: number) {
    particleDefs.forEach((def, i) => {
      const drift = particleDrift(def.seed, tMs);
      const amp = def.firefly ? 1.5 : 1;
      particlePositions[i * 3] = def.base[0] + drift[0] * amp;
      particlePositions[i * 3 + 1] = def.base[1] + drift[1] * amp;
      particlePositions[i * 3 + 2] = def.base[2] + drift[2] * amp;
      if (def.firefly) {
        const pulse = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(tMs * 0.0018 + def.seed * 1.7));
        particleColors[i * 3] = fireflyColor.r * pulse;
        particleColors[i * 3 + 1] = fireflyColor.g * pulse;
        particleColors[i * 3 + 2] = fireflyColor.b * pulse;
      } else {
        particleColors[i * 3] = dustColor.r;
        particleColors[i * 3 + 1] = dustColor.g;
        particleColors[i * 3 + 2] = dustColor.b;
      }
    });
    particleGeometry.getAttribute("position").needsUpdate = true;
    particleGeometry.getAttribute("color").needsUpdate = true;
  }

  const tmpBody = new THREE.Matrix4();
  const tmpLocal = new THREE.Matrix4();
  const tmpOffset = new THREE.Vector3();
  const tmpWingQuat = new THREE.Quaternion();
  const MIRROR_X = new THREE.Matrix4().makeScale(-1, 1, 1);

  function updateBirds(tMs: number) {
    for (let flock = 0; flock < 3; flock++) {
      for (let bird = 0; bird < BIRDS_PER_FLOCK; bird++) {
        const index = flock * BIRDS_PER_FLOCK + bird;
        const pose = birdOrbit(tMs, flock, bird);
        const wing = birdWingPose(tMs, index);
        tmpPos.set(...pose.position);
        tmpQuat.setFromAxisAngle(UP, pose.heading);
        if (!wing.gliding) {
          tmpRoll.setFromAxisAngle(Z_AXIS, Math.sin(tMs * 0.008 + index * 1.3) * 0.35);
          tmpQuat.multiply(tmpRoll);
        }
        tmpScale.set(1, 1, 1);
        tmpBody.compose(tmpPos, tmpQuat, tmpScale);
        birdBodyMesh.setMatrixAt(index, tmpBody);
        birdTailMesh.setMatrixAt(index, tmpBody);
        // 右翼：肩部偏移後繞前軸（z）拍翅；左翼鏡像 X 後反向旋轉。
        tmpWingQuat.setFromAxisAngle(Z_AXIS, wing.wingAngle);
        tmpOffset.set(0.12, 0.06, 0.02);
        tmpLocal.compose(tmpOffset, tmpWingQuat, tmpScale);
        tmpMatrix.copy(tmpBody).multiply(tmpLocal);
        birdWingRMesh.setMatrixAt(index, tmpMatrix);
        tmpWingQuat.setFromAxisAngle(Z_AXIS, -wing.wingAngle);
        tmpOffset.set(-0.12, 0.06, 0.02);
        tmpLocal.compose(tmpOffset, tmpWingQuat, tmpScale).multiply(MIRROR_X);
        tmpMatrix.copy(tmpBody).multiply(tmpLocal);
        birdWingLMesh.setMatrixAt(index, tmpMatrix);
      }
    }
    birdBodyMesh.instanceMatrix.needsUpdate = true;
    birdWingRMesh.instanceMatrix.needsUpdate = true;
    birdWingLMesh.instanceMatrix.needsUpdate = true;
    birdTailMesh.instanceMatrix.needsUpdate = true;
  }

  function updateAmbientMotion(tMs: number) {
    for (const cloud of clouds) {
      const drift = particleDrift(cloud.seed, tMs);
      cloud.group.position.set(
        cloud.base[0] + drift[0] * 3,
        cloud.base[1] + drift[1] * 0.4,
        cloud.base[2] + drift[2] * 3
      );
    }
    for (let i = 0; i < STEAM_COUNT; i++) {
      const pose = steamPuffPose(tMs, 40 + i);
      const drift = particleDrift(40 + i, tMs);
      tmpPos.set(STEAM_BASE[0] + drift[0] * 0.3, STEAM_BASE[1] + pose.rise, STEAM_BASE[2] + drift[2] * 0.3);
      tmpQuat.identity();
      tmpScale.setScalar(pose.scale);
      tmpMatrix.compose(tmpPos, tmpQuat, tmpScale);
      steamMesh.setMatrixAt(i, tmpMatrix);
    }
    steamMesh.instanceMatrix.needsUpdate = true;
    for (const boat of bobbingSingles) {
      boat.obj.position.y = boat.baseY + floatingBob(tMs, boat.phase);
      boat.obj.rotation.z = 0.04 * Math.sin(tMs * 0.0009 + boat.phase);
    }
  }

  function applyEnvironmentMotion(now: number) {
    if (lastMotionNow !== null && !reduced) {
      motionTime += Math.min(100, Math.max(0, now - lastMotionNow));
    }
    lastMotionNow = now;
    const t = motionTime;

    if (waterNormal) {
      const scroll = waterScroll(t);
      waterNormal.offset.set(scroll.layerA[0], scroll.layerA[1]);
    }
    if (waterNormalLayer) {
      const scroll = waterScroll(t);
      waterNormalLayer.offset.set(scroll.layerB[0], scroll.layerB[1]);
    }

    if (reduced) {
      if (!motionRestored) {
        restoreMotionBases();
        for (const boat of bobbingSingles) {
          boat.obj.position.y = boat.baseY;
          boat.obj.rotation.z = 0;
        }
        motionRestored = true;
      }
    } else {
      motionRestored = false;
      for (const entry of motionEntries) {
        if (!entry.group.visible) continue;
        entry.bases.forEach((_, index) => composeEntryMatrix(entry, index, t));
        entry.mesh.instanceMatrix.needsUpdate = true;
      }
    }

    particles.visible = !reduced && dynPlan.particles;
    const birdsVisible = !reduced;
    birdBodyMesh.visible = birdsVisible;
    birdWingRMesh.visible = birdsVisible;
    birdWingLMesh.visible = birdsVisible;
    birdTailMesh.visible = birdsVisible;
    for (const cloud of clouds) cloud.group.visible = !reduced && dynPlan.clouds;
    steamMesh.visible = !reduced && dynPlan.steam;
    if (!reduced) {
      if (dynPlan.particles) updateParticles(t);
      updateBirds(t);
      updateAmbientMotion(t);
    }

    // 格磚主題模型動態：風機旋轉、卡牌／水晶／火箭浮動、尾焰抖動、微光脈動；
    // 減少動態或 low 分級（dynPlan.tileMotion 關）時停在起始姿態。
    const tileMotionFrozen = reduced || !dynPlan.tileMotion;
    for (const part of tileMotionParts) {
      if (part.rotor) part.rotor.rotation.z = tileMotionFrozen ? 0 : (t * 0.0012) % (Math.PI * 2);
      if (part.floater) part.floater.position.y = part.baseY + (tileMotionFrozen ? 0 : floatingBob(t, part.phase));
      if (part.flame) part.flame.scale.setScalar(tileMotionFrozen ? 0.001 : 0.85 + 0.3 * Math.sin(t * 0.02 + part.phase * 7));
      if (part.pulsing) part.pulsing.emissiveIntensity = tileMotionFrozen ? 0.6 : 0.65 + 0.45 * Math.sin(t * 0.004 + part.phase * 3);
    }

    // 光暈脈動：落點保持全亮，其餘依亮起順序錯相位。
    for (const [index, ring] of rings) {
      const order = litOrder.get(index);
      if (order === undefined) continue;
      const material = ring.material as THREE.MeshStandardMaterial;
      material.transparent = true;
      material.opacity = index === landingTile ? 1 : reduced ? 0.65 : glowPulseOpacity(t, order);
    }

    // 代表物跳躍：空中在起迄間插值並拉伸，落地接擠壓回復。
    for (const entry of pieceMeshes.values()) {
      if (!entry.hop) continue;
      const elapsed = now - entry.hop.started;
      const pose = hopPose(elapsed, walkStepMs);
      if (elapsed < walkStepMs) {
        const p = Math.min(1, elapsed / walkStepMs);
        entry.group.position.set(
          entry.hop.fromX + (entry.hop.toX - entry.hop.fromX) * p,
          (arMode ? 0.55 : 0.35) + pose.height,
          entry.hop.fromZ + (entry.hop.toZ - entry.hop.fromZ) * p
        );
      }
      entry.group.scale.set(pose.scaleXZ, pose.scaleY, pose.scaleXZ);
      if (elapsed > walkStepMs + LAND_SQUASH_MS) {
        entry.hop = undefined;
        entry.group.scale.setScalar(arMode ? 1.6 : 1);
      }
    }
  }

  updateParticles(0);
  updateBirds(0);

  function render() {
    renderer.info.reset();
    const now = performance.now();
    if (lastFrameNow !== null) {
      const dt = now - lastFrameNow;
      if (dt > 0) {
        // dt 夾限 250ms：切分頁回來的單幀長空檔只算一個低幀樣本，不會瞬間誤降。
        const fps = 1000 / Math.min(dt, 250);
        fpsEma = fpsEma === 0 ? fps : fpsEma * 0.9 + fps * 0.1;
        const next = adaptiveResolutionStep(adaptiveState, fps, now);
        if (next.pixelRatio !== adaptiveState.pixelRatio) {
          renderer.setPixelRatio(next.pixelRatio);
          composer?.setPixelRatio(next.pixelRatio);
        }
        adaptiveState = next;
      }
    }
    lastFrameNow = now;
    for (const label of landmarkLabels) label.quaternion.copy(camera.quaternion);
    for (const badge of pieceBadges) badge.quaternion.copy(camera.quaternion);
    // AR 疊合：裝飾群組隱藏，跳過環境動畫更新（粒子／鳥／雲／蒸氣不畫也不必算）。
    if (!arMode) applyEnvironmentMotion(now);
    if (diceAnim) {
      const elapsed = now - diceAnim.started;
      if (reduced) {
        applyDiceRest(diceAnim.value);
      } else {
        const pose = diceThrowPose(elapsed, diceAnim.duration, diceFaceEuler(diceAnim.value));
        diceMesh.position.set(DICE_REST[0], DICE_REST[1] + pose.height, DICE_REST[2]);
        diceMesh.rotation.set(...pose.rotation);
        diceMesh.scale.set(
          DICE_REST_SCALE * pose.scaleXZ,
          DICE_REST_SCALE * pose.scaleY,
          DICE_REST_SCALE * pose.scaleXZ
        );
        if (elapsed >= diceAnim.duration && puffStartedAt === null) puffStartedAt = now;
        if (elapsed > diceAnim.duration + LAND_SQUASH_MS + 40) applyDiceRest(diceAnim.value, false);
      }
    }
    if (puffStartedAt !== null) {
      const q = (now - puffStartedAt) / 380;
      if (q >= 1) {
        puff.visible = false;
        puffStartedAt = null;
      } else {
        puff.visible = true;
        const s = 0.6 + q * 1.7;
        puff.scale.set(s, s, s);
        (puff.material as THREE.MeshBasicMaterial).opacity = (1 - q) * 0.5;
      }
    }
    if (intro && !arMode) {
      const t = reduced ? 1 : introProgress(performance.now() - intro.started, intro.duration);
      applyCamera(sampleCameraTrack(introFrames, t));
      if (t >= 1 || reduced) finishIntro();
      drawScene();
      return;
    }
    if (arMode) {
      // AR：鏡頭由實體棋盤姿態驅動，逐點對齊影片像素（俯拍對齊實拍）；無姿態時不畫。
      if (arPose) {
        // 相機朝向由姿態旋轉直接組裝（已驗證四角誤差 <1px）：
        // r3 為外積方向（與真光軸反號），公式內已含負號；棋盤軸->世界軸為 (x,z,y) 重排。
        const { r1, r2, r3 } = arPose.rotation;
        const m = new THREE.Matrix4().makeBasis(
          new THREE.Vector3(r1[0], -r3[0], r2[0]),
          new THREE.Vector3(-r1[1], r3[1], -r2[1]),
          new THREE.Vector3(-r1[2], r3[2], -r2[2])
        );
        m.setPosition(arPose.pos[0], arPose.pos[1], arPose.pos[2]);
        camera.matrix.copy(m);
        camera.matrix.decompose(camera.position, camera.quaternion, camera.scale);
        camera.matrixAutoUpdate = false;
        camera.updateMatrixWorld(true);
        // FOV 對齊：焦距由影片像素經 letterbox 換算到畫布像素後再換 FOV。
        if (arPose.focalPx && arPose.focalPx > 0 && viewHeight > 0) {
          const vwVideo = arPose.videoWidth ?? 0;
          const vhVideo = arPose.videoHeight ?? 0;
          // 畫布尺寸以場景實際渲染尺寸為準（Game 傳入的是 AR 標籤畫布，可能尚未量測）；
          // letterbox 與焦距縮放都須對齊實際畫布，否則會以影片尺寸誤判。
          const cw = viewWidth;
          const ch = viewHeight;
          // contain 縮放：顯示尺寸 = min(cw/vw, ch/vh)；焦距隨縮放線性變化。
          const scale = vwVideo > 0 && vhVideo > 0 ? Math.min(cw / vwVideo, ch / vhVideo) : 1;
          const focalCanvas = arPose.focalPx * scale;
          const fovDeg = (2 * Math.atan(viewHeight / 2 / focalCanvas) * 180) / Math.PI;
          if (Math.abs(camera.fov - fovDeg) > 0.01) {
            camera.fov = fovDeg;
            camera.updateProjectionMatrix();
          }
          // 主點對齊：姿態在影片像素解出，主點是影片中心；three 預設畫布中心。
          // contain 後影片顯示區中心與畫布中心若不同，棋盤會整體偏一個 letterbox 偏移
          // （實測垂直約 63px）。用 setViewOffset 把投影主點移到影片中心在畫布上的位置。
          if (vwVideo > 0 && vhVideo > 0 && arPose.principalPoint) {
            const dispW = vwVideo * scale;
            const dispH = vhVideo * scale;
            const offX = (cw - dispW) / 2;
            const offY = (ch - dispH) / 2;
            const ppCanvasX = offX + arPose.principalPoint[0] * scale;
            const ppCanvasY = offY + arPose.principalPoint[1] * scale;
            // 依 three updateProjectionMatrix：left += offsetX*width/fullWidth、
            // top -= offsetY*height/fullHeight；主點在 NDC 的中心為 (-w/2+left, top-h/2)：
            // offsetX>0 使中心右移、offsetY>0 使 top 減小使中心下移並同時縮小高度…
            // 全尺寸=畫布且子視圖=全尺寸時 width/height 不變，中心偏移 = (dx, dy) 直接以像素給：
            // offsetX = dx、offsetY = dy（已驗證：dy>0 時畫面下移；方向反了則改負號）。
            const dx = ppCanvasX - cw / 2;
            const dy = ppCanvasY - ch / 2;
            camera.setViewOffset(cw, ch, dx, dy, cw, ch);
          }
        }
        drawScene();
      } else {
        renderer.render(scene, camera);
      }
      return;
    }
    controls.update();
    const clampedTarget = clampCamera({
      target: [controls.target.x, controls.target.y, controls.target.z],
      distance: camera.position.distanceTo(controls.target),
      pitch: cameraSpec().pitch,
      yaw: cameraSpec().yaw,
    }, bounds);
    controls.target.set(clampedTarget.target[0], clampedTarget.target[1], clampedTarget.target[2]);

    if (goal) {
      const t = Math.min(1, (performance.now() - goal.started) / goal.duration);
      const eased = t * t * (3 - 2 * t);
      applyCamera(lerpCamera(goal.from, goal.to, reduced ? 1 : eased));
      if (t >= 1) goal = null;
    }
    drawScene();
  }

  function pickTile(clientX: number, clientY: number) {
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    pointer.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(tileMeshes, false)[0];
    if (!hit || hit.faceIndex === null || hit.faceIndex === undefined) return null;
    const ranges = hit.object.userData.tileRanges as TileRange[] | undefined;
    const range = ranges?.find(
      (entry) => hit.faceIndex! >= entry.startFace && hit.faceIndex! < entry.startFace + entry.faceCount
    );
    return range?.tileIndex ?? null;
  }

  return {
    boardSpace: space,
    update,
    setDice,
    skipMotion() {
      // 跳過／手動選格：骰子與代表物直接落定（姿勢函式終點），粉塵一併清除。
      if (diceAnim) applyDiceRest(diceAnim.value);
      puffStartedAt = null;
      puff.visible = false;
      for (const entry of pieceMeshes.values()) {
        entry.hop = undefined;
        entry.group.scale.setScalar(arMode ? 1.6 : 1);
      }
    },
    resize(nextWidth, nextHeight) {
      const w = Math.max(1, nextWidth);
      const h = Math.max(1, nextHeight);
      viewWidth = w;
      viewHeight = h;
      renderer.setSize(w, h, false);
      composer?.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    },
    focusTile,
    followTile,
    restoreView,
    setArMode(enabled) {
      arMode = enabled;
      controls.enabled = !enabled;
      if (!enabled) {
        arPose = null;
        goal = null;
        camera.matrixAutoUpdate = true;
        camera.clearViewOffset();
        camera.fov = CAMERA_LIMITS.fovDeg;
        camera.updateProjectionMatrix();
        applyCamera(home);
      }
    },
    setArPose(worldPos, lookAt, rotation, opts) {
      arPose = {
        pos: worldPos,
        look: lookAt,
        rotation,
        focalPx: opts?.focalPx,
        videoWidth: opts?.videoWidth,
        videoHeight: opts?.videoHeight,
        principalPoint: opts?.principalPoint,
        canvasWidth: opts?.canvasWidth,
        canvasHeight: opts?.canvasHeight,
      };
    },
    skipIntro() {
      if (intro) finishIntro();
    },
    setReducedMotion(value) {
      reduced = value;
      if (reduced && intro) finishIntro();
      if (reduced) {
        // 減少動態：取消進行中的跳躍與骰子動畫，直接落定（狀態本身不變）。
        for (const entry of pieceMeshes.values()) {
          entry.hop = undefined;
          entry.group.scale.setScalar(arMode ? 1.6 : 1);
        }
        if (diceAnim) applyDiceRest(diceAnim.value);
        puffStartedAt = null;
        puff.visible = false;
      }
    },
    setEnvIntensity(value: number) {
      envIntensity = Number.isFinite(value) ? THREE.MathUtils.clamp(value, 0, 2) : 1;
      applyEnvIntensity();
    },
    setQuality(nextQuality?: QualityTier) {
      // undefined＝回到自動選級（依目前裝置能力與視窗重新解析）。
      const tier = nextQuality ?? autoTier(viewWidth, viewHeight);
      // 自動降級略過 HDRI 後，切到高/中畫質時補載環境光（計數只結算一次）。
      if (nextQuality !== undefined && tier !== "low") startEnvironmentLoad();
      const nextPlan = postFxForQuality(tier);
      if (nextPlan === plan) return;
      const shadowsChanged = nextPlan.shadows !== plan.shadows;
      plan = nextPlan;
      dynPlan = dynamicsPlanForQuality(tier);
      lodPlan = lodPlanForQuality(tier);
      for (const obj of minorScatterObjects) obj.visible = lodPlan.minorScatter;
      for (const obj of ornamentObjects) obj.visible = lodPlan.tileOrnaments;
      // 已建立材質的貼圖各向異性同步到新分級（新載入者建立時已依 lodPlan，舊者就地更新）。
      {
        const cap = Math.min(lodPlan.textureAnisotropy, renderer.capabilities.getMaxAnisotropy());
        scene.traverse((node) => {
          const mesh = node as THREE.Mesh;
          if (!mesh.isMesh) return;
          for (const material of meshMaterials(mesh)) {
            for (const value of Object.values(material as unknown as Record<string, unknown>)) {
              const tex = value as THREE.Texture;
              if (tex && tex.isTexture && tex.anisotropy !== cap) {
                tex.anisotropy = cap;
                tex.needsUpdate = true;
              }
            }
          }
        });
      }
      envIntensity = envIntensityForQuality(tier);
      applyEnvIntensity();
      renderer.shadowMap.enabled = nextPlan.shadows;
      sun.castShadow = nextPlan.shadows;
      if (nextPlan.shadowMapSize > 0) {
        sun.shadow.mapSize.set(nextPlan.shadowMapSize, nextPlan.shadowMapSize);
        if (sun.shadow.map) {
          sun.shadow.map.dispose();
          sun.shadow.map = null;
        }
      }
      if (shadowsChanged) {
        // shadowMap.enabled 執行期切換後，材質程式需重新編譯才會生效。
        scene.traverse((node) => {
          const mesh = node as THREE.Mesh;
          if (!mesh.isMesh) return;
          for (const material of meshMaterials(mesh)) material.needsUpdate = true;
        });
      }
      buildComposer(nextPlan);
    },
    pickTile,
    perfStats() {
      return {
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        fps: Math.round(fpsEma),
      };
    },
    render,
    dispose() {
      disposed = true;
      dracoLoader.dispose();
      controls.dispose();
      disposeComposer();
      envRenderTarget?.dispose();
      disposable.forEach((item) => item.dispose());
      renderer.dispose();
    },
  };
}
