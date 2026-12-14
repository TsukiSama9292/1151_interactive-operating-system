// 3D 主場景 — Three.js 只在瀏覽器建立；無 canvas／WebGL 時回 null，遊戲改用 2D 棋盤。
// 場景只讀遊戲狀態，不修改規則；程序化幾何打底，CC0 GLTF 模型非同步替換，失敗保留替代物。
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACO_DECODER_PATH, assetUrl, getAsset } from "./assets";
import { isWebGLAvailable } from "./ar-scene";
import { readCssColor, readCssColorString } from "./css-color";
import { PIECE_SPECS } from "./player-piece";
import { diceFaceEuler } from "./board-animation";
import {
  CAMERA_DEFAULTS, CAMERA_LIMITS, cameraBounds, clampCamera, createBoardSpace, followCamera,
  homeCamera, introKeyframes, introProgress, lerpCamera, sampleCameraTrack, tileColorToken,
  type BoardSpace, type CameraKeyframe, type CameraSpec, type TileSpace,
} from "./board-space";
import type { GameContext, GameState, TileType } from "./types";

const TILE_ICON: Record<TileType, string> = {
  start: "▶", quiz: "?", event: "⚡", chance: "✦", fate: "☁", jail: "⛓",
};

export function pieceOffsets(count: number): [number, number][] {
  if (count <= 1) return [[0, 0]];
  if (count === 2) return [[-0.18, 0], [0.18, 0]];
  if (count === 3) return [[-0.2, -0.14], [0.2, -0.14], [0, 0.2]];
  return [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]];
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
  sandRadius: 5.2,
  sandTop: 0.05,
  grassRadius: 3.58,
  grassTop: 0.06,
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
  { start = 0, spread = 0.24, scale = 1, y }: { start?: number; spread?: number; scale?: number; y?: number } = {}
): ScatterPlacement[] {
  const golden = Math.PI * (3 - Math.sqrt(5));
  return Array.from({ length: count }, (_, i) => {
    const angle = start + i * golden;
    const r = radius + ((i % 3) - 1) * spread;
    return {
      x: Math.sin(angle) * r,
      z: Math.cos(angle) * r,
      ...(y === undefined ? {} : { y }),
      scale: scale * (0.88 + ((i * 5) % 4) * 0.06),
      rotationY: angle + ((i % 5) * 0.7),
    };
  });
}

const SCATTER_SPECS: readonly ScatterSpec[] = [
  { assetId: "prop-tree-broadleaf", fit: 1.35, fallback: "tree", placements: ring(11, 4.28, { start: 0.45, spread: 0.2 }) },
  { assetId: "prop-tree-palm", fit: 1.4, fallback: "palm", placements: ring(7, 5.02, { start: 1.3, spread: 0.16, scale: 0.95 }) },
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
  /** 素材載入進度與結果；場景其餘功能不等素材，先以替代物完整可玩。 */
  onAssets?: (state: AssetLoadState) => void;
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
  setDice(value: number, rolling: boolean): void;
  resize(width: number, height: number): void;
  focusTile(index: number): void;
  followTile(index: number): void;
  restoreView(): void;
  skipIntro(): void;
  setReducedMotion(value: boolean): void;
  pickTile(clientX: number, clientY: number): number | null;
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
      position.set(placement.x, placement.y ?? 0, placement.z);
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
} = {}) {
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
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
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
    ctx.fillStyle = readCssColorString("--c-surface");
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
  { width = 800, height = 600, reducedMotion = false, intro: playIntro = true, onAssets }: BoardSceneOptions = {}
): BoardScene | null {
  if (!canvas || !isWebGLAvailable()) return null;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(readCssColor("--c-sky", 0xeaf3f7));
  scene.fog = new THREE.Fog(readCssColor("--c-sky", 0xeaf3f7), 34, 78);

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

  scene.add(new THREE.HemisphereLight(readCssColor("--c-sky", 0xeaf3f7), readCssColor("--c-paper", 0xf7f2e7), 1.7));
  const sun = new THREE.DirectionalLight(0xfff4e2, 2.3);
  sun.position.set(7, 13, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -7;
  sun.shadow.camera.right = 7;
  sun.shadow.camera.top = 7;
  sun.shadow.camera.bottom = -7;
  scene.add(sun);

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

  // 島嶼底座：水面 → 沙灘圓島 → 草地 → 中央石廣場；棋盤環踩在草地上。
  const water = new THREE.Mesh(
    track(new THREE.CylinderGeometry(ISLAND.waterRadius, ISLAND.waterRadius, 0.18, 72)),
    track(new THREE.MeshStandardMaterial({
      color: readCssColor("--c-ocean", 0xa9d6e2),
      roughness: 0.46,
      metalness: 0.08,
    }))
  );
  water.position.y = ISLAND.waterY;
  water.receiveShadow = true;
  scene.add(water);

  const sandMaterial = track(new THREE.MeshStandardMaterial({
    color: readCssColor("--c-sand", 0xe8d8b4),
    roughness: 0.92,
    metalness: 0,
  }));
  const sand = new THREE.Mesh(
    track(new THREE.CylinderGeometry(ISLAND.sandRadius, ISLAND.sandRadius + 0.25, 0.7, 64)),
    sandMaterial
  );
  sand.position.y = ISLAND.sandTop - 0.35;
  sand.receiveShadow = true;
  scene.add(sand);

  const grass = new THREE.Mesh(
    track(new THREE.CylinderGeometry(ISLAND.grassRadius, ISLAND.grassRadius + 0.04, 0.14, 56)),
    track(new THREE.MeshStandardMaterial({ color: readCssColor("--c-grass", 0x79a85b), roughness: 0.86 }))
  );
  grass.position.y = ISLAND.grassTop - 0.07;
  grass.receiveShadow = true;
  scene.add(grass);

  const plaza = new THREE.Mesh(
    track(new THREE.CylinderGeometry(ISLAND.plazaRadius, ISLAND.plazaRadius, 0.05, 40)),
    track(new THREE.MeshStandardMaterial({ color: readCssColor("--c-stone", 0xb6ae9e), roughness: 0.8 }))
  );
  plaza.position.y = ISLAND.plazaTop - 0.025;
  plaza.receiveShadow = true;
  scene.add(plaza);

  const tileMeshes: THREE.Mesh[] = [];
  const rings = new Map<number, THREE.Mesh>();
  const tileLabelTextures: THREE.Texture[] = [];

  function addTile(tile: TileSpace) {
    const color = readCssColor(tileColorToken(tile.type));
    const mesh = new THREE.Mesh(
      track(new THREE.BoxGeometry(tile.size[0], 0.26, tile.size[1])),
      track(new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.05 }))
    );
    mesh.position.set(tile.position[0], tile.position[1], tile.position[2]);
    mesh.rotation.y = tile.rotationY;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.tileIndex = tile.index;
    scene.add(mesh);
    tileMeshes.push(mesh);

    const label = new THREE.Mesh(
      track(new THREE.PlaneGeometry(tile.size[0] * 0.94, tile.size[1] * 0.5)),
      track(new THREE.MeshBasicMaterial({
        map: (() => {
          const texture = labelTexture(`${TILE_ICON[tile.type]} ${tile.name}`);
          if (texture) tileLabelTextures.push(texture);
          return texture;
        })(),
        transparent: true,
      }))
    );
    label.rotation.x = -Math.PI / 2;
    label.position.set(tile.position[0], tile.position[1] + 0.14, tile.position[2]);
    scene.add(label);

    const ring = new THREE.Mesh(
      track(new THREE.TorusGeometry(tile.size[0] * 0.4, 0.055, 8, 32)),
      track(new THREE.MeshStandardMaterial({
        color: readCssColor("--c-gold", 0xb8823c),
        emissive: readCssColor("--c-gold", 0xb8823c),
        emissiveIntensity: 0.7,
      }))
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(tile.position[0], tile.position[1] + 0.17, tile.position[2]);
    ring.visible = false;
    scene.add(ring);
    rings.set(tile.index, ring);
  }
  space.tiles.forEach(addTile);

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
    const label = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.9, 0.23)),
      track(new THREE.MeshBasicMaterial({ map: labelTexture(landmark.label), transparent: true }))
    );
    // 標籤不屬於替代物：模型載入後仍要保留，讓三座地標一眼可辨。
    // 綠能標籤往鏡頭方向推一點，避免投影落在後方圖書館立面上。
    label.position.set(
      landmark.position[0],
      ISLAND.landmarkY + (landmark.kind === "library" ? 1.95 : landmark.kind === "energy" ? 1.55 : 1.28),
      landmark.position[2] + (landmark.kind === "energy" ? 1.3 : 0)
    );
    scene.add(label);
    landmarkLabels.push(label);
    scene.add(group);
    landmarkFallbacks.set(landmark.kind, group);

    // 石質基座：讓地標有落地重量，也統一三座地標的視覺高度。
    const plinth = new THREE.Mesh(
      track(new THREE.BoxGeometry(landmark.size[0] * 1.18, 0.12, landmark.size[1] * 1.18)),
      track(new THREE.MeshStandardMaterial({ color: readCssColor("--c-stone", 0xb6ae9e), roughness: 0.8 }))
    );
    plinth.position.set(landmark.position[0], ISLAND.landmarkY - 0.06, landmark.position[2]);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    scene.add(plinth);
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
  const TOTAL_ASSETS =
    islandLandmarks().reduce((count, landmark) => count + landmark.parts.length, 0) +
    SCATTER_SPECS.length + SINGLE_SPECS.length + SAND_TEXTURES.length;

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
    scene.add(group);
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
      position.set(placement.x, placement.y ?? 0, placement.z);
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

  const scatterFallbacks = new Map<string, THREE.Group>();
  for (const spec of SCATTER_SPECS) {
    const group = buildScatterFallback(spec);
    scene.add(group);
    scatterFallbacks.set(spec.assetId, group);
  }

  const singleFallbacks = new Map<string, THREE.Group>();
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
    scene.add(group);
    singleFallbacks.set(spec.assetId, group);
  }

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
      scene.add(instanceScatter(gltf.scene, spec.placements));
      const fallback = scatterFallbacks.get(spec.assetId);
      if (fallback) fallback.visible = false;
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
      scene.add(gltf.scene);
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
      if (slot === "map") {
        sandMaterial.map = texture;
        sandMaterial.color.set(0xffffff);
      } else if (slot === "normalMap") {
        sandMaterial.normalMap = texture;
        sandMaterial.normalScale.set(0.6, 0.6);
      } else {
        sandMaterial.roughnessMap = texture;
      }
      sandMaterial.needsUpdate = true;
    }).catch((error) => failAsset(id, error)).finally(settleAsset);
  }

  reportAssets();
  for (const landmark of islandLandmarks()) void loadLandmark(landmark);
  for (const spec of SCATTER_SPECS) void loadScatter(spec);
  for (const spec of SINGLE_SPECS) void loadSingle(spec);
  for (const [id, slot] of SAND_TEXTURES) loadSandTexture(id, slot);

  // 代表物：四色方塊＋頂面編號＋不同底座形狀，與列印素材同一份規格。
  const pieceMeshes = new Map<string, { group: THREE.Group; base: THREE.Mesh }>();
  const baseGeometries: Record<string, THREE.BufferGeometry> = {
    square: track(new THREE.CylinderGeometry(0.27, 0.27, 0.04, 4)),
    circle: track(new THREE.CylinderGeometry(0.27, 0.27, 0.04, 24)),
    hex: track(new THREE.CylinderGeometry(0.27, 0.27, 0.04, 6)),
    diamond: track(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 4)),
  };

  for (const spec of PIECE_SPECS) {
    const group = new THREE.Group();
    const color = readCssColor(spec.colorToken);
    const base = new THREE.Mesh(baseGeometries[spec.baseShape], track(new THREE.MeshStandardMaterial({ color, roughness: 0.45 })));
    base.rotation.y = spec.baseShape === "diamond" ? Math.PI / 4 : 0;
    base.castShadow = true;
    group.add(base);

    const pieceHex = readCssColorString(spec.colorToken);
    const texture = labelTexture(String(spec.number), {
      ink: readCssColorString(spec.inkToken),
      background: pieceHex,
    });
    if (texture) disposable.push(texture);
    const cube = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.42, 0.42, 0.42)),
      track(new THREE.MeshStandardMaterial({ color, map: texture, roughness: 0.4, metalness: 0.1 }))
    );
    cube.position.y = 0.25;
    cube.castShadow = true;
    group.add(cube);
    group.visible = false;
    scene.add(group);
    pieceMeshes.set(spec.index.toString(), { group, base });
  }

  // 3D 骰子：點數貼圖順序對應 BoxGeometry 六面；翻滾只是旋轉，最終朝向由點數決定。
  const diceFaceTextures: (THREE.Texture | null)[] = [2, 5, 3, 4, 1, 6].map((value) => {
    const texture = pipTexture(value);
    if (texture) disposable.push(texture);
    return texture;
  });
  const diceMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.66, 0.66, 0.66)),
    diceFaceTextures.map((texture) => {
      const material = new THREE.MeshStandardMaterial({ map: texture ?? undefined, color: readCssColor("--c-surface", 0xffffff), roughness: 0.35 });
      disposable.push(material);
      return material;
    })
  );
  diceMesh.position.set(0, 1.05, 2.35);
  diceMesh.scale.setScalar(0.82);
  diceMesh.castShadow = true;
  scene.add(diceMesh);
  let diceRolling = false;
  let diceStarted = 0;
  let diceValue = 1;

  function setDice(value: number, rolling: boolean) {
    if (Number.isInteger(value) && value >= 1 && value <= 6) diceValue = value;
    if (rolling) {
      if (!diceRolling) diceStarted = performance.now();
      diceRolling = true;
      return;
    }
    diceRolling = false;
    diceMesh.rotation.set(...diceFaceEuler(diceValue));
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
        mesh.group.position.set(tx + offsets[i][0], 0.34, tz + offsets[i][1]);
        mesh.group.userData.playerId = player.id;
      });
    }
    for (const [key, mesh] of pieceMeshes) {
      const index = Number(key);
      if (index >= players.length) mesh.group.visible = false;
    }
    const current = players[turnIndex];
    const landing = current ? (walkTile ?? current.position) : null;
    const lit = new Set(litTiles);
    if (landing !== null) lit.add(landing);
    for (const [index, ring] of rings) {
      ring.visible = lit.has(index);
      const isLanding = index === landing;
      ring.scale.setScalar(isLanding ? 1.1 : 0.92);
      (ring.material as THREE.MeshStandardMaterial).opacity = isLanding ? 1 : 0.65;
      (ring.material as THREE.MeshStandardMaterial).transparent = !isLanding;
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

  function render() {
    for (const label of landmarkLabels) label.quaternion.copy(camera.quaternion);
    if (diceRolling) {
      const t = performance.now() - diceStarted;
      diceMesh.rotation.set(t * 0.011, t * 0.017, Math.sin(t * 0.002) * 0.5);
    }
    if (intro) {
      const t = reduced ? 1 : introProgress(performance.now() - intro.started, intro.duration);
      applyCamera(sampleCameraTrack(introFrames, t));
      if (t >= 1 || reduced) finishIntro();
      renderer.render(scene, camera);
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
    renderer.render(scene, camera);
  }

  function pickTile(clientX: number, clientY: number) {
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    pointer.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(tileMeshes, false)[0];
    return typeof hit?.object.userData.tileIndex === "number" ? hit.object.userData.tileIndex : null;
  }

  return {
    boardSpace: space,
    update,
    setDice,
    resize(nextWidth, nextHeight) {
      const w = Math.max(1, nextWidth);
      const h = Math.max(1, nextHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    },
    focusTile,
    followTile,
    restoreView,
    skipIntro() {
      if (intro) finishIntro();
    },
    setReducedMotion(value) {
      reduced = value;
      if (reduced && intro) finishIntro();
    },
    pickTile,
    render,
    dispose() {
      disposed = true;
      dracoLoader.dispose();
      controls.dispose();
      tileLabelTextures.forEach((texture) => texture.dispose());
      disposable.forEach((item) => item.dispose());
      renderer.dispose();
    },
  };
}
