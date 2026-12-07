// Three.js AR 場景 — 本機模組、透明疊合、只讀狀態，不修改遊戲。
// 3D 物件以程式幾何體產生；WebGL 不可用時回 null，遊戲仍可手動玩完。

import * as THREE from "../vendor/three.module.js";
import { createProjector, createMarkerSpecs } from "./ar-render.js";

let webglProbe = null;
const tokenColors = ["--c-accent", "--c-gold", "--c-success", "--tile-chance"];
const fallbackColors = [0x2f6f8f, 0xb8823c, 0x2e7d54, 0x7561a3];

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

function playerColors() {
  const style = getComputedStyle(document.documentElement);
  return tokenColors.map((token, i) => {
    const hex = style.getPropertyValue(token).trim();
    const value = /^#[0-9a-f]{6}$/i.test(hex) ? parseInt(hex.slice(1), 16) : fallbackColors[i];
    return value;
  });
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
  let frame = 0;
  let reduced = reducedMotion;

  function update(cornerCenters, players, refs, viewport = null) {
    const project = createProjector(cornerCenters, refs);
    const specs = createMarkerSpecs(players, project, refs, { reducedMotion: reduced, viewport });
    for (const m of markers) {
      group.remove(m);
      m.geometry.dispose();
      m.material.dispose();
    }
    markers = [];
    const colors = playerColors();
    for (const spec of specs) {
      if (!spec.position) continue;
      const radius = Math.max(6, spec.size * 0.45);
      const color = colors[spec.playerIndex % colors.length];
      const mesh = new THREE.Mesh(
        new THREE.TorusGeometry(radius, Math.max(2, radius * 0.18), 8, 24),
        new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.25, side: THREE.DoubleSide })
      );
      mesh.position.set(spec.position[0], spec.position[1], 0);
      mesh.userData.animated = spec.animated;
      group.add(mesh);
      markers.push(mesh);
    }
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
    renderer.render(scene, camera);
  }

  return {
    update,
    render,
    setReducedMotion(flag) { reduced = flag; },
    resize(w, h) {
      camera.right = w;
      camera.bottom = h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    },
    dispose() {
      for (const m of markers) { m.geometry.dispose(); m.material.dispose(); }
      markers = [];
      group.clear();
      scene.clear();
      renderer.dispose();
      renderer.forceContextLoss?.();
    },
  };
}
