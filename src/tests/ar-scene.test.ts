// @vitest-environment jsdom
// Vitest：AR 場景降級路徑（工單 05）— 無 WebGL／無 canvas 不中斷遊戲
import { expect, test } from "vitest";
import { createArScene, isWebGLAvailable, prefersReducedMotion } from "../lib/ar-scene";

test("沒有 canvas 或 WebGL 時 createArScene 回 null", () => {
  const scene = createArScene(null, { width: 320, height: 180 });
  expect(scene).toBeNull();
  expect(typeof isWebGLAvailable()).toBe("boolean");
});

test("無 WebGL 時即使有 canvas 也回 null，不拋例外", () => {
  const canvas = document.createElement("canvas");
  expect(createArScene(canvas, { width: 320, height: 180 })).toBeNull();
});

test("prefersReducedMotion 回傳布林值，不依賴 matchMedia 存在", () => {
  expect(typeof prefersReducedMotion()).toBe("boolean");
});
