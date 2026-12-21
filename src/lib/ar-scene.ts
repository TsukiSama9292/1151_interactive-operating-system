// Three.js AR 場景 — 本機套件、透明疊合、只讀狀態，不修改遊戲。
// 3D 物件以程式幾何體產生；WebGL 不可用時回 null，遊戲仍可手動玩完。

import * as THREE from "three";
import { createProjector, createMarkerSpecs } from "./ar-render";
import { hologramSpec, simplifiedOverlaySpecs, tileFrameSpecs, tileIndicatorSpecs } from "./ar-content";
import { tileColorToken } from "./board-space";
import { readCssColor as cssColor } from "./css-color";
import { PIECE_SPECS } from "./player-piece";

let webglProbe: boolean | null = null;
const pieceColors = PIECE_SPECS.map((piece) => piece.colorToken);
// 唯一的色彩來源是 tokens.css；這裡只有「讀不到 CSS 變數時」的中性渲染色，
// 不重複任何 token 值（css-color.ts 提供同一個中性色）。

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

function playerColors() {
  return pieceColors.map((token) => cssColor(token));
}

interface ArSceneOptions {
  width?: number;
  height?: number;
  reducedMotion?: boolean;
  /** 全息效能開關（工單 14）：關閉時只剩光環徽章；預設開啟（程序化低面數成本極低）。 */
  hologram?: boolean;
}

export function createArScene(canvas: HTMLCanvasElement | null, { width = 320, height = 180, reducedMotion = false, hologram: hologramEnabled = true }: ArSceneOptions = {}) {
  if (!canvas || !isWebGLAvailable()) return null;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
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
  const hologramMeshes: THREE.Mesh[] = [];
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

  // 文字標籤：以 canvas 繪字產生材質貼在平面上（GPU 數字／回合提示／格位型別），
  // 不載入外部字型或模型；繪字失敗時靜默略過文字，幾何光環仍顯示。
  const textMaterialCache = new Map<string, THREE.MeshBasicMaterial>();
  function textMaterial(text: string) {
    const cached = textMaterialCache.get(text);
    if (cached) return cached;
    try {
      const c = document.createElement("canvas");
      c.width = 512; c.height = 96;
      const ctx2d = c.getContext("2d");
      if (!ctx2d) return null;
      ctx2d.font = "600 44px sans-serif";
      ctx2d.textAlign = "center";
      ctx2d.textBaseline = "middle";
      ctx2d.fillStyle = "rgba(0,0,0,0.55)";
      const label = text.replace(/[^\x20-\x7E\u2000-\u2bff\u4e00-\u9fff]/g, "").slice(0, 24) || "·";
      ctx2d.fillText(label, 256, 52);
      ctx2d.fillStyle = "#ffffff";
      ctx2d.fillText(label, 256, 48);
      const tex = new THREE.CanvasTexture(c);
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
      textMaterialCache.set(text, mat);
      return mat;
    } catch {
      return null;
    }
  }
  function addTextMesh(list: THREE.Mesh[], text: string, position: number[]) {
    const mat = textMaterial(text);
    if (!mat) return;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(110, 21), mat);
    mesh.position.set(position[0], position[1], 1);
    group.add(mesh);
    list.push(mesh);
  }

  function update(cornerCenters: any, players: any, refs: any, viewport: any = null, content: any = null) {
    const project = createProjector(cornerCenters, refs);
    clearMeshes(markers);
    clearMeshes(contentMeshes);
    hologramMeshes.length = 0;
    const colors = playerColors();

    for (const spec of createMarkerSpecs(players, project, refs, { reducedMotion: reduced, viewport })) {
      if (!spec.position) continue;
      const radius = Math.max(6, spec.size * 0.45);
      const color = colors[spec.playerIndex % colors.length];
      const mesh = addMesh(markers, new THREE.TorusGeometry(radius, Math.max(2, radius * 0.18), 8, 24), color, spec.position, { emissive: color });
      mesh.userData.animated = spec.animated;
    }

    if (!content?.board || !project) return;
    // 簡化疊合（工單 05）：當前格光環 + GPU 數值牌 + 當前玩家提示。
    // 文字（GPU 數字、玩家名）以 canvas 上的 2D 標籤由 Game 顯示；這裡只畫光環與提示錨點幾何。
    const overlay = simplifiedOverlaySpecs(content.state ?? null, content.board, project, refs, viewport);
    if (overlay.halo?.position) {
      const color = cssColor(tileColorToken(overlay.halo.kind));
      const radius = Math.max(8, (refs.cell ?? 130) * 0.42 * (viewport ? Math.min(viewport.width / (viewport.srcWidth || 1280), viewport.height / (viewport.srcHeight || 1040)) : 1));
      const ring = addMesh(contentMeshes, new THREE.TorusGeometry(radius, Math.max(2, radius * 0.12), 8, 32), color, overlay.halo.position, { emissive: color });
      ring.userData.animated = !reduced;
    }
    // 透視格框（工單 13）：玻璃白線＋型別色微光，貼合實體格位；角點不全的格子跳過。
    for (const frame of tileFrameSpecs(content.board, project, refs, viewport)) {
      if (frame.corners.some((c: any) => !c)) continue;
      const points = (frame.corners as number[][]).map((c) => new THREE.Vector3(c[0], c[1], 0));
      const geometry = new THREE.BufferGeometry().setFromPoints(points);
      const typeColor = new THREE.Color(cssColor(tileColorToken(frame.kind))).lerp(new THREE.Color(cssColor("--c-surface")), 0.35);
      const line = new THREE.LineLoop(geometry, new THREE.LineBasicMaterial({ color: typeColor, transparent: true, opacity: 0.85 }));
      group.add(line);
      contentMeshes.push(line as unknown as THREE.Mesh);
    }
    for (const card of overlay.gpuCards) {
      if (!card.position) continue;
      // card.playerId 為遊戲 id（p1..p4）；players 參數以 ArUco id（10..13）標示代表物，
      // 兩者索引用同一玩家序號對齊（players[i] ↔ state.players[i]）。
      const idx = Math.max(0, (content.state?.players ?? []).findIndex((p: any) => p.id === card.playerId));
      const color = colors[idx % colors.length];
      addMesh(contentMeshes, new THREE.BoxGeometry(10, 10, 10), color, [card.position[0], card.position[1] - 34], { emissive: color });
      addTextMesh(contentMeshes, card.label, [card.position[0], card.position[1] - 34]);
    }
    if (overlay.turnHint?.position) {
      addMesh(contentMeshes, new THREE.ConeGeometry(9, 18, 4), cssColor("--c-gold"), [overlay.turnHint.position[0], overlay.turnHint.position[1] - 46], { emissive: cssColor("--c-gold") });
      addTextMesh(contentMeshes, overlay.turnHint.label, [overlay.turnHint.position[0], overlay.turnHint.position[1] - 46]);
    }
    // 當前格全息（工單 14）：半透明八面體錨定格中央（不偏移到鄰格），徽章文字用其圖示＋格名；
    // 無全息規格時退回既有光環＋指標文字。
    const holo = hologramEnabled
      ? hologramSpec(content.state ?? null, content.board, project, refs, viewport, { reducedMotion: reduced })
      : null;
    if (holo) {
      const color = cssColor(tileColorToken(holo.kind));
      const hologramGem = addMesh(contentMeshes, new THREE.OctahedronGeometry(Math.max(6, holo.size * 0.42)), color,
        [holo.position[0], holo.position[1]], { opacity: 0.5 });
      (hologramGem.material as THREE.MeshStandardMaterial).emissive = new THREE.Color(color);
      (hologramGem.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.55;
      hologramGem.userData.baseY = holo.position[1];
      if (holo.animated) hologramMeshes.push(hologramGem);
      addTextMesh(contentMeshes, `${holo.icon} ${holo.label}`, [holo.position[0], holo.position[1] + holo.size * 1.1]);
    } else if (overlay.halo?.position) {
      const spec = tileIndicatorSpecs(content.board, project, refs, viewport).find((s: any) => s.tile === overlay.halo.tile);
      if (spec) addTextMesh(contentMeshes, `${spec.icon} ${spec.label}`, [spec.position[0], spec.position[1] + 30]);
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
      contentMeshes.forEach((mesh) => {
        if (!mesh.userData.animated) return;
        mesh.scale.setScalar(1 + Math.sin(frame * 0.05) * 0.04);
      });
      // 全息輕微浮動；減少動態時不位移（animated 才登記，見 update）。
      for (const gem of hologramMeshes) {
        gem.position.y = (gem.userData.baseY as number) + Math.sin(frame * 0.05) * 4;
        gem.rotation.y = frame * 0.02;
      }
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
      for (const material of textMaterialCache.values()) {
        material.map?.dispose();
        material.dispose();
      }
      textMaterialCache.clear();
      group.clear();
      scene.clear();
      renderer.dispose();
      // 保留 canvas 的 WebGL context：相機關閉後再開啟會沿用同一個 canvas；
      // forceContextLoss 會讓第二次建立 renderer 失敗。
    },
  };
}
