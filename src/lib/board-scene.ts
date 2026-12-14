// 3D 主場景 — Three.js 只在瀏覽器建立；無 canvas／WebGL 時回 null，遊戲改用 2D 棋盤。
// 場景只讀遊戲狀態，不修改規則；所有幾何與貼圖皆程序化產生，不載入外部模型。
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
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

export interface IslandLandmark {
  kind: "datacenter" | "energy" | "library";
  label: string;
  position: [number, number, number];
  size: [number, number];
}

// 中央島的固定配置；位置是棋盤世界座標，與 20 格共用同一尺度。
export function islandLandmarks(): IslandLandmark[] {
  return [
    { kind: "datacenter", label: "資料中心", position: [-1.05, 0, -0.55], size: [1.15, 0.95] },
    { kind: "energy", label: "綠能", position: [1.0, 0, -0.55], size: [1.0, 0.95] },
    { kind: "library", label: "圖書館", position: [0, 0, 0.95], size: [1.35, 0.85] },
  ];
}

interface BoardSceneOptions {
  width?: number;
  height?: number;
  reducedMotion?: boolean;
  /** 只有第一次載入舞台時播放建立鏡頭；切到相機 AR 再回來不重播。 */
  intro?: boolean;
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
  { width = 800, height = 600, reducedMotion = false, intro: playIntro = true }: BoardSceneOptions = {}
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
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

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

  scene.add(new THREE.HemisphereLight(readCssColor("--c-sky", 0xeaf3f7), readCssColor("--c-paper", 0xf7f2e7), 1.1));
  const sun = new THREE.DirectionalLight(0xffffff, 1.7);
  sun.position.set(5, 11, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -7;
  sun.shadow.camera.right = 7;
  sun.shadow.camera.top = 7;
  sun.shadow.camera.bottom = -7;
  scene.add(sun);

  const disposable: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(item: T): T => {
    disposable.push(item);
    return item;
  };

  // 島嶼底座與水面：讓棋盤看起來是浮在淺色天空中的立體島。
  const base = new THREE.Mesh(
    track(new THREE.BoxGeometry(space.extent * 2 + 0.8, 0.34, space.extent * 2 + 0.8)),
    track(new THREE.MeshStandardMaterial({ color: readCssColor("--c-paper", 0xf7f2e7), roughness: 0.9 }))
  );
  base.position.y = -0.12;
  base.receiveShadow = true;
  scene.add(base);

  const water = new THREE.Mesh(
    track(new THREE.CylinderGeometry(space.extent * 2.4, space.extent * 2.4, 0.12, 48)),
    track(new THREE.MeshStandardMaterial({ color: readCssColor("--c-water", 0xd9edf4), roughness: 0.6 }))
  );
  water.position.y = -0.3;
  water.receiveShadow = true;
  scene.add(water);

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

  // 中央島地標：資料中心、綠能、圖書館，全部以輕量幾何組合。
  for (const landmark of islandLandmarks()) {
    const group = new THREE.Group();
    group.position.set(...landmark.position);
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
      track(new THREE.PlaneGeometry(1.05, 0.27)),
      track(new THREE.MeshBasicMaterial({ map: labelTexture(landmark.label), transparent: true }))
    );
    label.position.set(0, 1.55, 0);
    label.rotation.x = -Math.PI / 5;
    group.add(label);
    scene.add(group);
  }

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
  diceMesh.position.set(0, 1.35, 0.15);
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
      controls.dispose();
      tileLabelTextures.forEach((texture) => texture.dispose());
      disposable.forEach((item) => item.dispose());
      renderer.dispose();
    },
  };
}
