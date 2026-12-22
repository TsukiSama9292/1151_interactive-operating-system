// Vitest：AR 姿態估計 — 前向投影驗證（已知斜拍相機應被還原）。
import { expect, test } from "vitest";
import { estimateArPose, isPoseUsable, poseToWorld } from "../lib/ar-pose";
import { vision } from "../lib/data";

const REF = vision.cornerReference;
const VW = 1280;
const VH = 720;
// three 垂直 FOV 42°：focalPx 以影像高換算。
const FOCAL = (VH / 2) / Math.tan((42 * Math.PI) / 360);

function norm3(v: [number, number, number]): [number, number, number] {
  const n = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / n, v[1] / n, v[2] / n];
}
function cross3(a: [number, number, number], b: [number, number, number]): [number, number, number] {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
const dot3 = (a: [number, number, number], b: [number, number, number]) =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** 前向投影：相機 C（棋盤座標，中心 495）看向中心，產生影像四角（y 向下）。
 * 慣例與 estimateArPose 一致：right = fwd×up、down = right×fwd（已驗證可還原）。 */
function project(C: [number, number, number]) {
  const O: [number, number, number] = [495, 495, 0];
  const fwd = norm3([O[0] - C[0], O[1] - C[1], O[2] - C[2]]);
  const up: [number, number, number] = [0, -1, 0];
  const rx = norm3(cross3(fwd, up));
  const uy = norm3(cross3(rx, fwd));
  return REF.map(([bx, by]) => {
    const d: [number, number, number] = [bx - C[0], by - C[1], -C[2]];
    return [VW / 2 + (FOCAL * dot3(rx, d)) / dot3(fwd, d), VH / 2 + (FOCAL * dot3(uy, d)) / dot3(fwd, d)];
  });
}

test("斜拍姿態：前向投影的四角應還原相機中心（平面＝棋盤 x/y，深度＝z）", () => {
  const C: [number, number, number] = [495, 950, 2100];
  const corners = project(C);
  // 不傳 focalPx：焦距應由單應自解並還原 C（舊版用假設 42° 會差 40%）。
  const pose = estimateArPose(corners, REF, { principalPoint: [VW / 2, VH / 2] });
  expect(pose).not.toBeNull();
  expect(isPoseUsable(pose)).toBe(true);
  expect(pose!.focalPx).toBeGreaterThan(0);
  expect(pose!.position[0]).toBeCloseTo(C[0], -1);
  expect(pose!.position[1]).toBeCloseTo(C[1], -1);
  expect(pose!.position[2]).toBeCloseTo(Math.abs(C[2]), -1);
});

test("poseToWorld：斜拍相機應落在棋盤南側上方，且格中心映射到世界格中心", () => {
  const C: [number, number, number] = [495, 950, 2100];
  const corners = project(C);
  const pose = estimateArPose(corners, REF, { principalPoint: [VW / 2, VH / 2] })!;
  // stride 1.12 ↔ 每格 130 單位，中心 (500,500) 為格網中心。
  const world = poseToWorld(pose, { stride: 1.12, cellSpan: vision.cell });
  const scale = 1.12 / 130;
  expect(world.position[0]).toBeCloseTo((495 - 500) * scale, 0);
  expect(world.position[1]).toBeCloseTo(2100 * scale, 0);
  expect(world.position[2]).toBeCloseTo((950 - 500) * scale, 0);
  expect(world.lookAt).toEqual([0, 0.2, 0]);
  // 格中心對齊：vision 格中心 (175,175) 應映射到世界 (-2.8, -2.8)。
  const cellWorld = poseToWorld(
    { position: [175, 175, 0], lookDir: [0, 0, 1], reprojectionError: 0, focalPx: null, rotation: pose.rotation },
    { stride: 1.12, cellSpan: vision.cell }
  );
  expect(cellWorld.position[0]).toBeCloseTo(-2.8, 5);
  expect(cellWorld.position[2]).toBeCloseTo(-2.8, 5);
});

test("四角不足或退化回 null", () => {
  expect(estimateArPose(null, REF)).toBeNull();
  expect(estimateArPose([[0, 0]], REF)).toBeNull();
  expect(estimateArPose([[0, 0], [0, 0], [0, 0], [0, 0]], REF)).toBeNull();
});
