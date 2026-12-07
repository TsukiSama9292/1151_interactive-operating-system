// Three.js AR 場景 — 本機套件、透明疊合、只讀狀態，不修改遊戲。
// 3D 物件以程式幾何體產生；WebGL 不可用時回 null，遊戲仍可手動玩完。

import * as THREE from "three";
import { createProjector, createMarkerSpecs } from "./ar-render";
import { stationSpecs, tileIndicatorSpecs } from "./ar-content";

let webglProbe: boolean | null = null;
const tokenColors = ["--c-accent", "--c-gold", "--c-success", "--tile-chance"];
// 唯一的色彩來源是 tokens.css；這裡只有「讀不到 CSS 變數時」的中性渲染色，
// 不重複任何 token 值。
const NEUTRAL_COLOR = 0x888888;

export function isWebGLAvailable() {
  if (webglProbe !== null) return webglProbe;
  if (typeof WebGLRenderingContext === "undefined") {
    webglProbe = false;
    return false;
  }
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    webglProbe = !!gl;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    webglProbe = false;
  }
  return webglProbe;
}

const motionQuery = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
let motionReduced = motionQuery?.matches ?? false;
motionQuery?.addEventListener?.("change", (event) => {
  motionReduced = event.matches;
});

export function prefersReducedMotion() {
  return motionReduced;
}

function cssColor(token: string) {
  const hex = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  return /^#[0-9a-f]{6}$/i.test(hex) ? parseInt(hex.slice(1), 16) : NEUTRAL_COLOR;
}

function playerColors() {
  return tokenColors.map((token) => cssColor(token));
}

interface ArSceneOptions {
  width?: number;
  height?: number;
  reducedMotion?: boolean;
}

export function createArScene(canvas: HTMLCanvasElement | null, { width = 320, height = 180, reducedMotion = false }: ArSceneOptions = {}) {
  if (!canvas || !isWebGLAvailable()) return null;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(0, width, 0, height, -1000, 1000); // y 向下，與影像座標一致
  camera.position.z = 100;
  scene.add(new THREE.AmbientLight(0xffffff, 1.4));

  const group = new THREE.Group();
  scene.add(group);
  const markers: THREE.Mesh[] = [];
  const contentMeshes: THREE.Mesh[] = [];
  const effectMeshes: THREE.Mesh[] = [];
  let activeEffect: { mesh: THREE.Mesh; start: number; duration: number } | null = null;
  let frame = 0;
  let reduced = reducedMotion;

  function clearMeshes(list: THREE.Mesh[]) {
    for (const mesh of list) {
      group.remove(mesh);
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
    list.length = 0;
  }

  function addMesh(list: THREE.Mesh[], geometry: THREE.BufferGeometry, color: number, position: number[], { emissive = 0, opacity = 1 } = {}) {
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: 0.3, opacity, transparent: opacity < 1, side: THREE.DoubleSide })
    );
    mesh.position.set(position[0], position[1], 0);
    group.add(mesh);
    list.push(mesh);
    return mesh;
  }

  function update(cornerCenters: any, players: any, refs: any, viewport: any = null, content: any = null) {
    const project = createProjector(cornerCenters, refs);
    clearMeshes(markers);
    clearMeshes(contentMeshes);
    const colors = playerColors();

    for (const spec of createMarkerSpecs(players, project, refs, { reducedMotion: reduced, viewport })) {
      if (!spec.position) continue;
      const radius = Math.max(6, spec.size * 0.45);
      const color = colors[spec.playerIndex % colors.length];
      const mesh = addMesh(markers, new THREE.TorusGeometry(radius, Math.max(2, radius * 0.18), 8, 24), color, spec.position, { emissive: color });
      mesh.userData.animated = spec.animated;
    }

    if (!content?.board || !project) return;
    for (const spec of stationSpecs(content.board, content.players ?? players, project, refs, viewport)) {
      const owned = spec.owner !== null;
      const color = owned ? colors[spec.owner % colors.length] : cssColor("--c-muted");
      const height = owned ? Math.max(20, spec.price / 10) : Math.max(10, spec.price / 25);
      addMesh(contentMeshes, new THREE.CylinderGeometry(Math.max(4, spec.price / 40), Math.max(5, spec.price / 34), height, 8), color, spec.position, { emissive: owned ? color : 0x000000 });
      if (owned) addMesh(contentMeshes, new THREE.BoxGeometry(Math.max(14, spec.price / 20), 4, Math.max(14, spec.price / 20)), color, [spec.position[0], spec.position[1] + height / 2]);
    }
    // 格位型別 → 不同幾何形狀（不只靠顏色區分）；單一對照表，不重複 switch。
    const geometryByKind: Record<string, (size: number) => THREE.BufferGeometry> = {
      start: (size) => new THREE.BoxGeometry(size, size, size),
      quiz: (size) => new THREE.ConeGeometry(size, size * 1.6, 6),
      station: (size) => new THREE.CylinderGeometry(size, size, size * 1.4, 6),
      chance: (size) => new THREE.OctahedronGeometry(size),
      fate: (size) => new THREE.TetrahedronGeometry(size),
    };
    for (const spec of tileIndicatorSpecs(content.board, project, refs, viewport)) {
      const size = Math.max(3, (viewport ? Math.min(viewport.width / 1280, viewport.height / 1040) : 1) * 14);
      const geometry = (geometryByKind[spec.kind] ?? ((s: number) => new THREE.SphereGeometry(s, 8, 6)))(size);
      const color = cssColor(`--tile-${spec.kind}`);
      addMesh(contentMeshes, geometry, color, [spec.position[0], spec.position[1] - 26]);
    }
  }

  // 特效放在獨立清單，不被 update() 清除；圖示＋文字由 UI 標籤顯示。
  function effect(spec: any) {
    if (!spec) return;
    clearMeshes(effectMeshes);
    activeEffect = null;
    const token = spec.kind === "quizCorrect" ? "--c-success" : spec.kind === "quizWrong" ? "--c-danger" : "--c-gold";
    const color = cssColor(token);
    const geometry = spec.kind === "card" ? new THREE.TorusGeometry(16, 4, 8, 16)
      : spec.kind === "quizWrong" ? new THREE.TetrahedronGeometry(18) : new THREE.OctahedronGeometry(18);
    const mesh = addMesh(effectMeshes, geometry, color, [camera.right / 2, camera.bottom / 2], { emissive: color });
    activeEffect = { mesh, start: performance.now(), duration: spec.duration };
  }

  function skipEffect() {
    clearMeshes(effectMeshes);
    activeEffect = null;
  }

  function render() {
    frame += 1;
    if (!reduced) {
      markers.forEach((mesh, index) => {
        if (!mesh.userData.animated) return;
        mesh.rotation.z = frame * 0.01 + index;
        mesh.scale.setScalar(1 + Math.sin(frame * 0.05 + index) * 0.04);
      });
    }
    if (activeEffect) {
      const elapsed = performance.now() - activeEffect.start;
      if (elapsed >= activeEffect.duration || reduced) {
        skipEffect();
      } else {
        activeEffect.mesh.rotation.z = frame * 0.08;
        activeEffect.mesh.scale.setScalar(1 + (elapsed / activeEffect.duration) * 0.6);
      }
    }
    renderer.render(scene, camera);
  }

  return {
    update,
    effect,
    skipEffect,
    render,
    setReducedMotion(flag: boolean) { reduced = flag; },
    resize(newWidth: number, newHeight: number) {
      camera.right = newWidth;
      camera.bottom = newHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(newWidth, newHeight, false);
    },
    dispose() {
      clearMeshes(markers);
      clearMeshes(contentMeshes);
      clearMeshes(effectMeshes);
      activeEffect = null;
      group.clear();
      scene.clear();
      renderer.dispose();
      renderer.forceContextLoss?.();
    },
  };
}
