// 骰子與走路動畫 — 純計算、確定性、不碰 React／DOM／Three.js。
// 骰面最終朝向與走路順序只由狀態決定，動畫時間只影響過程，不影響結果。
import { walkPath } from "./board-space";

// Box/RoundedBox 材質面順序（+x、-x、+y、-y、+z、-z）對應的點數；
// 場景建材質與測試共用此單一來源，避免兩處各寫一份而漂移。
export const DICE_FACE_VALUES: readonly number[] = Object.freeze([2, 5, 3, 4, 1, 6]);

const FACE_NORMALS: Readonly<Record<number, readonly [number, number, number]>> = Object.freeze({
  1: [0, 0, 1], 2: [1, 0, 0], 3: [0, 1, 0], 4: [0, -1, 0], 5: [-1, 0, 0], 6: [0, 0, -1],
});

/** 指定點數的骰面法線（未旋轉前的朝向）。 */
export function diceFaceNormal(value: number): [number, number, number] {
  const normal = FACE_NORMALS[value];
  return normal ? [...normal] : [0, 1, 0];
}

// 回傳讓指定點數朝上（+y，玩家從上方讀點數）的 Euler 旋轉；對面（7-點數）同時朝下。
const FACE_EULER: Record<number, [number, number, number]> = Object.freeze<Record<number, [number, number, number]>>({
  1: [-Math.PI / 2, 0, 0],
  2: [0, 0, Math.PI / 2],
  3: [0, 0, 0],
  4: [Math.PI, 0, 0],
  5: [0, 0, -Math.PI / 2],
  6: [Math.PI / 2, 0, 0],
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
