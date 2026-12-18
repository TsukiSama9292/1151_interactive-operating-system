// @vitest-environment jsdom
// Vitest：3D 主場景（工單 05）— 無 WebGL 時安全降級，純資料部分可獨立驗證。
import { expect, test } from "vitest";
import { createBoardScene, islandLandmarks, pieceOffsets, tileDecalPlacement, TILE_DECAL_SCALE, SCENE_MODEL_IDS } from "../lib/board-scene";
import { createBoardSpace } from "../lib/board-space";
import { ASSETS, getAsset } from "../lib/assets";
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
    // 代表物方塊邊長 0.42：中心距至少 0.4 才不會互相蓋住編號。
    for (let i = 0; i < offsets.length; i++) {
      for (let j = i + 1; j < offsets.length; j++) {
        const dx = offsets[i][0] - offsets[j][0];
        const dz = offsets[i][1] - offsets[j][1];
        expect(Math.hypot(dx, dz)).toBeGreaterThanOrEqual(0.4);
      }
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

test("地標部件以 manifest id 引用模型，縮放與位移都是有限數值", () => {
  const partIds = new Set<string>();
  for (const landmark of islandLandmarks()) {
    expect(landmark.parts.length).toBeGreaterThan(0);
    for (const part of landmark.parts) {
      expect(getAsset(part.assetId).kind, `${part.assetId} 必須是模型`).toBe("model");
      expect(part.fit).toBeGreaterThan(0);
      expect(part.offset).toHaveLength(3);
      for (const value of part.offset) expect(Number.isFinite(value)).toBe(true);
      expect(partIds.has(part.assetId), `部件重複引用 ${part.assetId}`).toBe(false);
      partIds.add(part.assetId);
    }
  }
});

test("格頂插畫 decal 放置：20 格皆有、尺寸依格面比例、朝向沿格位外側、中心對齊格中心", () => {
  const space = createBoardSpace(board);
  expect(space.tiles).toHaveLength(20);
  for (const tile of space.tiles) {
    const placement = tileDecalPlacement(tile);
    expect(placement.tileIndex).toBe(tile.index);
    expect(placement.width).toBeCloseTo(tile.size[0] * TILE_DECAL_SCALE);
    expect(placement.height).toBeCloseTo(tile.size[1] * TILE_DECAL_SCALE);
    expect(placement.width).toBeLessThanOrEqual(tile.size[0]);
    expect(placement.height).toBeLessThanOrEqual(tile.size[1]);
    // 朝向與格位磚身一致（外側閱讀正立），中心不偏移。
    expect(placement.rotationY).toBe(tile.rotationY);
    expect(placement.rotationY).toBeCloseTo(Math.atan2(tile.outward[0], tile.outward[1]));
    expect(placement.center).toEqual([tile.position[0], tile.position[2]]);
  }
});

test("場景引用 manifest 的全部模型素材，沒有下載了卻沒用到的檔案", () => {
  const manifestModels = ASSETS.filter((entry) => entry.kind === "model").map((entry) => entry.id);
  expect([...SCENE_MODEL_IDS].sort()).toEqual(manifestModels.sort());
  expect(new Set(SCENE_MODEL_IDS).size).toBe(SCENE_MODEL_IDS.length);
});
