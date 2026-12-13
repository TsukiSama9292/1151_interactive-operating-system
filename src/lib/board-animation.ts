// 骰子與走路動畫 — 純計算、確定性、不碰 React／DOM／Three.js。
// 骰面最終朝向與走路順序只由狀態決定，動畫時間只影響過程，不影響結果。
import { walkPath } from "./board-space";

// BoxGeometry 面順序：+x=2、-x=5、+y=3、-y=4、+z=1、-z=6。
// 這裡回傳讓指定點數朝向鏡頭（+z）的 Euler 旋轉。
const FACE_EULER: Record<number, [number, number, number]> = Object.freeze<Record<number, [number, number, number]>>({
  1: [0, 0, 0],
  2: [0, -Math.PI / 2, 0],
  3: [Math.PI / 2, 0, 0],
  4: [-Math.PI / 2, 0, 0],
  5: [0, Math.PI / 2, 0],
  6: [0, Math.PI, 0],
});

export function diceFaceEuler(value: number): [number, number, number] {
  const euler = FACE_EULER[value];
  return euler ? [...euler] : [0, 0, 0];
}

export interface WalkPlan {
  path: number[];
  stepMs: number;
  totalMs: number;
}

export function walkPlan(start: number, steps: number, boardSize: number, stepMs: number): WalkPlan {
  if (!Number.isFinite(stepMs) || stepMs <= 0) throw new Error(`walk plan stepMs must be positive, got ${stepMs}`);
  const path = walkPath(start, steps, boardSize);
  return { path, stepMs, totalMs: path.length * stepMs };
}
