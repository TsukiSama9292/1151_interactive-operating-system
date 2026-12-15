// 3D 虛擬棋盤 — 只用於 CV demo，不是遊戲執行期程式。
// 以 Three.js 把 board-layout.svg／piece-*.svg 貼成有厚度、有陰影的棋盤與棋子，
// 輸出固定 1280×720 畫格給 ffmpeg 轉成 Y4M，再餵給 Chromium 的假攝影機。
import * as THREE from "/node_modules/three/build/three.module.js";

const params = new URLSearchParams(window.location.search);
// 場景參數都可由 query 覆寫，方便調整相機角度、影片長度與棋子位置。
const intParam = (name, fallback) => {
  const value = Number.parseInt(params.get(name) ?? "", 10);
  return Number.isFinite(value) ? value : fallback;
};

const WIDTH = 1280;
const HEIGHT = 720;
const FPS = 15;
const DURATION = Math.max(1, intParam("duration", 4));
const BOARD_SIZE = Math.max(2, intParam("size", 6));
const BOARD_UNITS = 990;
const ORIGIN = 110;
const CELL = 130;
const PIECE_SIZE = 112;
const PIECE_HEIGHT = 26;
// 棋子往棋盤中心內縮，避免蓋到四角的 ArUco 標記（角落棋子尤其注意）。
const INSET = 30;

const TARGET_TILE = intParam("target", 9);
const START_TILE = intParam("from", 0);
const FIXED_TILES = (params.get("others") ?? "17,2")
  .split(",")
  .map((value) => Number.parseInt(value, 10))
  .filter((value) => Number.isFinite(value));
// 棋子先在起點停留，滑到目標格後再停留；讓 App 有時間先顯示摘要，
// 也讓 demo 影片看起來像真的移動了一步。
const MOVE_START = intParam("moveStart", 2);
const MOVE_END = Math.max(MOVE_START + 1, intParam("moveEnd", 3));

const canvas = document.getElementById("scene");
const status = document.getElementById("status");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(WIDTH, HEIGHT, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xcfc8ba);

const camera = new THREE.PerspectiveCamera(38, WIDTH / HEIGHT, 10, 6000);
const ELEVATION = THREE.MathUtils.degToRad(intParam("tilt", 55));
const DISTANCE = intParam("distance", 1560);

// 與 src/lib/ui.ts 的 ringCell 相同：外圈 index → (row, col)，0 在右下、順時針。
function ringCell(index, size) {
  const side = size - 1;
  if (index <= side) return { row: side, col: side - index };
  if (index <= side * 2) return { row: side - (index - side), col: 0 };
  if (index <= side * 3) return { row: 0, col: index - side * 2 };
  return { row: index - side * 3, col: side };
}

function tileCenter(tile) {
  const { row, col } = ringCell(tile, BOARD_SIZE);
  return [ORIGIN + CELL * col + CELL / 2, ORIGIN + CELL * row + CELL / 2];
}

// 影像座標（y 向下、原點左上）→ Three.js 平面座標（中心為原點）。
function toScene([x, y]) {
  return [x - BOARD_UNITS / 2, y - BOARD_UNITS / 2];
}

function placeCamera(t) {
  const azimuth = THREE.MathUtils.degToRad(2) * Math.sin((2 * Math.PI * t) / DURATION);
  camera.position.set(
    DISTANCE * Math.cos(ELEVATION) * Math.sin(azimuth),
    DISTANCE * Math.sin(ELEVATION),
    DISTANCE * Math.cos(ELEVATION) * Math.cos(azimuth)
  );
  camera.lookAt(0, 0, 0);
}

// 燈光：環境光維持標記對比，方向光負責立體感與陰影。
scene.add(new THREE.AmbientLight(0xffffff, 1.15));
const key = new THREE.DirectionalLight(0xffffff, 1.55);
key.position.set(520, 1100, 380);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.left = -700;
key.shadow.camera.right = 700;
key.shadow.camera.top = 700;
key.shadow.camera.bottom = -700;
key.shadow.camera.near = 200;
key.shadow.camera.far = 2600;
key.shadow.bias = -0.0005;
scene.add(key);
const fill = new THREE.DirectionalLight(0xffffff, 0.35);
fill.position.set(-500, 700, -400);
scene.add(fill);

// 桌面：接收棋子與棋盤的陰影。
const desk = new THREE.Mesh(
  new THREE.PlaneGeometry(4200, 4200),
  new THREE.MeshStandardMaterial({ color: 0xb9b0a0, roughness: 0.95 })
);
desk.rotation.x = -Math.PI / 2;
desk.position.y = -21;
desk.receiveShadow = true;
scene.add(desk);

const loader = new THREE.TextureLoader();
const textureOptions = (texture) => {
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  return texture;
};

async function buildBoard() {
  const group = new THREE.Group();

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(BOARD_UNITS, 20, BOARD_UNITS),
    new THREE.MeshStandardMaterial({ color: 0xf1ece0, roughness: 0.9 })
  );
  base.position.y = -10;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const texture = textureOptions(await loader.loadAsync("/src/assets/board-layout.svg"));
  const top = new THREE.Mesh(
    new THREE.PlaneGeometry(BOARD_UNITS, BOARD_UNITS),
    new THREE.MeshStandardMaterial({ map: texture, roughness: 1 })
  );
  top.rotation.x = -Math.PI / 2;
  top.position.y = 0.15;
  top.receiveShadow = true;
  group.add(top);

  scene.add(group);
}

// 棋子中心往棋盤中心內縮，避免蓋到角落標記；回傳 Three.js 平面座標。
function piecePosition(tile) {
  const [cx, cy] = tileCenter(tile);
  const dx = BOARD_UNITS / 2 - cx;
  const dy = BOARD_UNITS / 2 - cy;
  const length = Math.hypot(dx, dy) || 1;
  return toScene([cx + (dx / length) * INSET, cy + (dy / length) * INSET]);
}

let movingPiece = null;
let movingFrom = null;
let movingTo = null;

async function buildPiece(id, tile) {
  const [sx, sy] = piecePosition(tile);

  const group = new THREE.Group();
  group.position.set(sx, 0, sy);
  if (id === 10) {
    movingPiece = group;
    movingFrom = piecePosition(START_TILE);
    movingTo = piecePosition(TARGET_TILE);
    group.position.set(movingFrom[0], 0, movingFrom[1]);
  }

  const sideColor = id === 10 ? 0xb4432f : id === 11 ? 0x2f6f8f : 0x7561a3;
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(PIECE_SIZE * 0.94, PIECE_HEIGHT, PIECE_SIZE * 0.94),
    new THREE.MeshStandardMaterial({ color: sideColor, roughness: 0.62 })
  );
  body.position.y = PIECE_HEIGHT / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const texture = textureOptions(await loader.loadAsync(`/src/assets/piece-${id}.svg`));
  const top = new THREE.Mesh(
    new THREE.PlaneGeometry(PIECE_SIZE, PIECE_SIZE),
    new THREE.MeshStandardMaterial({ map: texture, roughness: 1 })
  );
  top.rotation.x = -Math.PI / 2;
  top.position.y = PIECE_HEIGHT + 0.15;
  top.castShadow = true;
  group.add(top);

  scene.add(group);
}

function updateMovingPiece(time) {
  if (!movingPiece) return;
  const k = THREE.MathUtils.clamp((time - MOVE_START) / (MOVE_END - MOVE_START), 0, 1);
  const eased = k * k * (3 - 2 * k);
  movingPiece.position.x = movingFrom[0] + (movingTo[0] - movingFrom[0]) * eased;
  movingPiece.position.z = movingFrom[1] + (movingTo[1] - movingFrom[1]) * eased;
}

window.renderAt = (time) => {
  placeCamera(time);
  updateMovingPiece(time);
  renderer.render(scene, camera);
};

async function main() {
  await buildBoard();
  await buildPiece(10, TARGET_TILE);
  await Promise.all(FIXED_TILES.map((tile, index) => buildPiece(11 + index, tile)));
  window.renderAt(0);
  status.textContent = `3D 棋盤 · ${FPS}fps · ${DURATION}s · 格位 ${START_TILE} → ${TARGET_TILE}`;
  window.__ready = true;
}

main().catch((error) => {
  status.textContent = `3D 場景失敗：${error.message}`;
  window.__error = String(error);
});
