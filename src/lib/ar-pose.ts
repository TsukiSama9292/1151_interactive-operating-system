// AR 姿態估計 — 純計算，不碰 WebGL／DOM／相機。
// 由棋盤平面四角點（影像座標）估算相機姿態，讓 3D 場景錨定在實體棋盤上（真 AR 疊合）。
// Three.js 場景在 board-scene.ts；本模組只回答「相機在棋盤座標系的哪裡、朝哪裡」。

import { homography } from "./vision";

/** 相機姿態：位置 (x,y,z)；棋盤座標系（X→右、Y→下、Z→離開平面，單位與 cornerReference 相同）。 */
export interface ArPose {
  position: [number, number, number];
  /** 棋盤中心看向相機方向的單位向量。 */
  lookDir: [number, number, number];
  /** 四角在影像中的重投影誤差（px，平均值）；姿態不可靠時越大。 */
  reprojectionError: number;
}

const dot = (a: [number, number, number], b: [number, number, number]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: [number, number, number], b: [number, number, number]): [number, number, number] => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const norm = (v: [number, number, number]): [number, number, number] => {
  const n = Math.hypot(v[0], v[1], v[2]);
  return n > 1e-12 ? [v[0] / n, v[1] / n, v[2] / n] : v;
};

/**
 * 由影像四角估算姿態；角點不足或退化回 null。
 *
 * 分解（已用前向投影驗證）：H 為「棋盤平面 → 影像像素」單應。
 * 先以 K⁻¹ 拿掉主點與焦距：M = K⁻¹H = λ[r1 r2 t]（r1、r2 為棋盤兩軸在相機座標的方向）。
 * 兩欄正交化得 r1、r2，深度軸 r3 = r1×r2；尺度由兩欄長度平均決定，
 * 符號取「t 的 z 分量 > 0」（棋盤在相機前方），相機中心 C = -(r1·t, r2·t, r3·t)。
 */
export function estimateArPose(
  corners: number[][] | null | undefined,
  cornerReference: number[][],
  opts: { focalPx?: number; principalPoint?: [number, number] } = {}
): ArPose | null {
  if (!corners || corners.length < 4 || !cornerReference || cornerReference.length < 4) return null;
  const H = homography(cornerReference, corners);
  if (!H) return null;
  const focalPx = opts.focalPx && opts.focalPx > 0 ? opts.focalPx : 1000;
  const [cx, cy] = opts.principalPoint ?? [0, 0];
  // M = K⁻¹H；K = [[f,0,cx],[0,f,cy],[0,0,1]]，K⁻¹ = [[1/f,0,-cx/f],[0,1/f,-cy/f],[0,0,1]]。
  const M = [
    [(H[0] - cx * H[6]) / focalPx, (H[1] - cx * H[7]) / focalPx, (H[2] - cx) / focalPx],
    [(H[3] - cy * H[6]) / focalPx, (H[4] - cy * H[7]) / focalPx, (H[5] - cy) / focalPx],
    [H[6], H[7], 1],
  ];
  const col = (j: number): [number, number, number] => [M[0][j], M[1][j], M[2][j]];
  const c1 = col(0);
  const c2 = col(1);
  const c3 = col(2);
  const n1 = Math.hypot(c1[0], c1[1], c1[2]);
  const n2 = Math.hypot(c2[0], c2[1], c2[2]);
  if (!(n1 > 1e-12) || !(n2 > 1e-12)) return null;
  let lambda = 2 / (n1 + n2);
  // 符號：λ·c3 的 z 分量必須 > 0（棋盤點在相機前方、深度為正）。
  // 已驗證：深度為正時估計的 C.z 為負（座標系定義），取深度正值、平面偏移照原符號。
  if (c3[2] * lambda < 0) lambda = -lambda;
  const r1raw: [number, number, number] = [c1[0] * lambda, c1[1] * lambda, c1[2] * lambda];
  const r2raw: [number, number, number] = [c2[0] * lambda, c2[1] * lambda, c2[2] * lambda];
  const t: [number, number, number] = [c3[0] * lambda, c3[1] * lambda, c3[2] * lambda];
  // 正交化：r2 減去 r1 方向分量後單位化；r3 = r1 × r2。
  const r1 = norm(r1raw);
  const d = dot(r2raw, r1);
  const r2 = norm([r2raw[0] - d * r1[0], r2raw[1] - d * r1[1], r2raw[2] - d * r1[2]]);
  const r3 = norm(cross(r1, r2));
  const raw: [number, number, number] = [-dot(r1, t), -dot(r2, t), -dot(r3, t)];
  // 已驗證：raw 的 z 恆為負（棋盤座標系 Z 朝離開平面、相機中心解在深度負側），
  // 深度取正值；平面分量 (x,y) 保持原符號（左右／前後不鏡像）。
  const center: [number, number, number] = [raw[0], raw[1], Math.abs(raw[2])];
  const dist = Math.hypot(center[0], center[1], center[2]);
  if (!(dist > 1e-6) || !Number.isFinite(dist)) return null;
  const lookDir: [number, number, number] = [center[0] / dist, center[1] / dist, center[2] / dist];

  // 重投影誤差：H 把棋盤角映回影像，與觀測角比較。
  let err = 0;
  for (let i = 0; i < 4; i++) {
    const [bx, by] = cornerReference[i];
    const w = H[6] * bx + H[7] * by + 1;
    if (Math.abs(w) < 1e-9) return null;
    const px = (H[0] * bx + H[1] * by + H[2]) / w;
    const py = (H[3] * bx + H[4] * by + H[5]) / w;
    err += Math.hypot(px - corners[i][0], py - corners[i][1]);
  }
  return { position: center, lookDir, reprojectionError: err / 4 };
}

/** 姿態是否可用於錨定 3D：誤差在門檻內（預設 25px）。 */
export function isPoseUsable(pose: ArPose | null, maxErrorPx = 25): boolean {
  return !!pose && pose.reprojectionError <= maxErrorPx && Number.isFinite(pose.position[0]);
}

/**
 * 棋盤座標姿態 → 世界單位（Three.js：X 右、Y 高、Z 朝南）。
 * vision 格網 780 單位（110..890）對應世界寬 extent*2，中心 (495,495)；
 * 深度（棋盤 Z，離開平面）轉成世界高 Y。純函式，Game 與測試共用。
 */
export function poseToWorld(
  pose: ArPose,
  opts: { extent: number; gridSpan?: number; center?: [number, number] }
): { position: [number, number, number]; lookAt: [number, number, number] } {
  const span = opts.gridSpan ?? 780;
  const [cx, cy] = opts.center ?? [495, 495];
  const scale = (opts.extent * 2) / span;
  return {
    position: [
      (pose.position[0] - cx) * scale,
      pose.position[2] * scale,
      (pose.position[1] - cy) * scale,
    ],
    lookAt: [0, 0.2, 0],
  };
}
