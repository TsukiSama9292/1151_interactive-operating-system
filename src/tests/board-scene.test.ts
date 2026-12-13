// @vitest-environment jsdom
// Vitest：3D 主場景（工單 05）— 無 WebGL 時安全降級，純資料部分可獨立驗證。
import { expect, test } from "vitest";
import { createBoardScene, islandLandmarks, pieceOffsets } from "../lib/board-scene";
import { board } from "../lib/data";

test("沒有 canvas 或 WebGL 時 createBoardScene 回 null，不拋例外", () => {
  expect(createBoardScene(null, board, { width: 800, height: 600 })).toBeNull();
  const canvas = document.createElement("canvas");
  expect(createBoardScene(canvas, board, { width: 800, height: 600 })).toBeNull();
});

test("同一格多位玩家時，代表物以互不重疊的格內偏移排列", () => {
  for (const count of [1, 2, 3, 4]) {
    const offsets = pieceOffsets(count);
    expect(offsets).toHaveLength(count);
    const keys = offsets.map(([x, z]) => `${x.toFixed(3)},${z.toFixed(3)}`);
    expect(new Set(keys).size).toBe(count);
    for (const [x, z] of offsets) {
      expect(Math.abs(x)).toBeLessThan(0.31);
      expect(Math.abs(z)).toBeLessThan(0.31);
    }
  }
});

test("中央島有三個可辨識地標，且都落在棋盤中央區域", () => {
  const landmarks = islandLandmarks();
  expect(landmarks.map((item) => item.label)).toEqual(["資料中心", "綠能", "圖書館"]);
  expect(landmarks.map((item) => item.kind)).toEqual(["datacenter", "energy", "library"]);
  for (const landmark of landmarks) {
    expect(Math.abs(landmark.position[0])).toBeLessThan(2);
    expect(Math.abs(landmark.position[2])).toBeLessThan(2);
    expect(landmark.size[0]).toBeGreaterThan(0);
    expect(landmark.size[1]).toBeGreaterThan(0);
  }
});
