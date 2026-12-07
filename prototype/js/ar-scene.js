// Three.js AR 場景 — 本機模組、透明疊合、只讀狀態，不修改遊戲。
// 3D 物件以程式幾何體產生；WebGL 不可用時回 null，遊戲仍可手動玩完。

import * as THREE from "../vendor/three.module.js";
import { createProjector, createMarkerSpecs } from "./ar-render.js";
import { stationSpecs, tileIndicatorSpecs } from "./ar-content.js";

let webglProbe = null;
const tokenColors = ["--c-accent", "--c-gold", "--c-success", "--tile-chance"];
const fallbackColors = [0x2f6f8f, 0xb8823c, 0x2e7d54, 0x7561a3];
const fallbackByToken = {
  "--c-accent": 0x2f6f8f, "--c-gold": 0xb8823c, "--c-success": 0x2e7d54,
  "--c-danger": 0xb4432f, "--c-muted": 0x5c6b76,
  "--tile-start": 0x2e7d54, "--tile-quiz": 0x4f7fab, "--tile-station": 0xb8823c,
  "--tile-chance": 0x7561a3, "--tile-fate": 0xb4432f, "--tile-charging": 0x2f6f8f,
};

export function isWebGLAvailable() {
  if (webglProbe !== null) return webglProbe;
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
motionQuery?.addEventListener?.("change", (e) => { motionReduced = e.matches; });

export function prefersReducedMotion() {
  return motionReduced;
}

function cssColor(token, fallback) {
  const hex = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  return /^#[0-9a-f]{6}$/i.test(hex) ? parseInt(hex.slice(1), 16) : fallback;
}

function playerColors() {
  return tokenColors.map((token, i) => cssColor(token, fallbackColors[i]));
}

export function createArScene(canvas, { width, height, reducedMotion = false } = {}) {
  if (!canvas || !isWebGLAvailable()) return null;
  let renderer;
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
  let markers = [];
  let contentMeshes = [];
  let effectMeshes = [];
  let activeEffect = null;
  let frame = 0;
  let reduced = reducedMotion;

  function clearMeshes(list) {
    for (const m of list) {
      group.remove(m);
      m.geometry.dispose();
      m.material.dispose();
    }
    list.length = 0;
  }

  function addMesh(list, geometry, color, position, { emissive = 0, opacity = 1 } = {}) {
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: 0.3, opacity, transparent: opacity < 1, side: THREE.DoubleSide })
    );
    mesh.position.set(position[0], position[1], 0);
    group.add(mesh);
    list.push(mesh);
    return mesh;
  }

  function update(cornerCenters, players, refs, viewport = null, content = null) {
    const project = createProjector(cornerCenters, refs);
    clearMeshes(markers);
    clearMeshes(contentMeshes);
    const colors = playerColors();

    // 玩家棋子光環
    for (const spec of createMarkerSpecs(players, project, refs, { reducedMotion: reduced, viewport })) {
      if (!spec.position) continue;
      const radius = Math.max(6, spec.size * 0.45);
      const color = colors[spec.playerIndex % colors.length];
      const mesh = addMesh(markers, new THREE.TorusGeometry(radius, Math.max(2, radius * 0.18), 8, 24), color, spec.position, { emissive: color });
      mesh.userData.animated = spec.animated;
    }

    if (!content?.board || !project) return;
    // 算力站 3D 模型：有主＝玩家色高塔＋底座；無主＝灰色矮底座（不只靠顏色區分）
    for (const s of stationSpecs(content.board, content.players ?? players, project, refs, viewport)) {
      const owned = s.owner !== null;
      const color = owned ? colors[s.owner % colors.length] : cssColor("--c-muted", fallbackByToken["--c-muted"]);
      const height = owned ? Math.max(20, s.price / 10) : Math.max(10, s.price / 25);
      addMesh(contentMeshes, new THREE.CylinderGeometry(Math.max(4, s.price / 40), Math.max(5, s.price / 34), height, 8), color, s.position, { emissive: owned ? color : 0x000000 });
      if (owned) addMesh(contentMeshes, new THREE.BoxGeometry(Math.max(14, s.price / 20), 4, Math.max(14, s.price / 20)), color, [s.position[0], s.position[1] + height / 2]);
    }
    // 格位型別指示：不同幾何形狀，不只靠顏色；icon／label 由 UI 標籤呈現
    const shape = { start: "box", quiz: "cone", station: "cylinder", chance: "octa", fate: "tetra", charging: "sphere" };
    for (const s of tileIndicatorSpecs(content.board, project, refs, viewport)) {
      const size = Math.max(3, (viewport ? Math.min(viewport.width / 1280, viewport.height / 1040) : 1) * 14);
      const kind = shape[s.kind] ?? "sphere";
      const geometry = kind === "box" ? new THREE.BoxGeometry(size, size, size)
        : kind === "cone" ? new THREE.ConeGeometry(size, size * 1.6, 6)
        : kind === "cylinder" ? new THREE.CylinderGeometry(size, size, size * 1.4, 6)
        : kind === "octa" ? new THREE.OctahedronGeometry(size)
        : kind === "tetra" ? new THREE.TetrahedronGeometry(size)
        : new THREE.SphereGeometry(size, 8, 6);
      const color = cssColor(`--tile-${s.kind}`, fallbackByToken[`--tile-${s.kind}`] ?? fallbackByToken["--c-muted"]);
      addMesh(contentMeshes, geometry, color, [s.position[0], s.position[1] - 26]);
    }
  }

  // 特效：3D 標記放在獨立清單，不被 update() 清除；圖示＋文字由 UI 標籤顯示。
  function effect(spec) {
    if (!spec) return;
    clearMeshes(effectMeshes);
    activeEffect = null;
    const token = spec.kind === "quizCorrect" ? "--c-success" : spec.kind === "quizWrong" ? "--c-danger" : "--c-gold";
    const color = cssColor(token, fallbackByToken[token]);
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
      markers.forEach((m, i) => {
        if (!m.userData.animated) return;
        m.rotation.z = frame * 0.01 + i;
        m.scale.setScalar(1 + Math.sin(frame * 0.05 + i) * 0.04);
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
    setReducedMotion(flag) { reduced = flag; },
    resize(w, h) {
      camera.right = w;
      camera.bottom = h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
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
