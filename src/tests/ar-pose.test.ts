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

/** 前向投影：相機 C（棋盤座標，中心 495）看向中心，產生影像四角（y 向下）。 */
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
  const pose = estimateArPose(corners, REF, { focalPx: FOCAL, principalPoint: [VW / 2, VH / 2] });
  expect(pose).not.toBeNull();
  expect(isPoseUsable(pose)).toBe(true);
  // 允許 ±12% 誤差（正交化與焦距近似）。
  expect(pose!.position[0]).toBeCloseTo(C[0], -1);
  expect(pose!.position[1]).toBeCloseTo(C[1], -1);
  expect(pose!.position[2]).toBeCloseTo(Math.abs(C[2]), -1);
});

test("poseToWorld：斜拍相機應落在棋盤南側上方（x≈0、高≈深度、z 偏南）", () => {
  const C: [number, number, number] = [495, 950, 2100];
  const corners = project(C);
  const pose = estimateArPose(corners, REF, { focalPx: FOCAL, principalPoint: [VW / 2, VH / 2] })!;
  // extent 3.3：格網 780 單位 = 世界寬 6.6。
  const world = poseToWorld(pose, { extent: 3.3 });
  expect(world.position[0]).toBeCloseTo(0, 0);
  expect(world.position[1]).toBeCloseTo((2100 * 6.6) / 780, 0);
  expect(world.position[2]).toBeCloseTo(((950 - 495) * 6.6) / 780, 0);
  expect(world.lookAt).toEqual([0, 0.2, 0]);
});

test("四角不足或退化回 null", () => {
  expect(estimateArPose(null, REF)).toBeNull();
  expect(estimateArPose([[0, 0]], REF)).toBeNull();
  expect(estimateArPose([[0, 0], [0, 0], [0, 0], [0, 0]], REF)).toBeNull();
});
