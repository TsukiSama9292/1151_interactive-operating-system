// 工單 04：AR 對位與 3D 標記規格（node --test）
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createProjector, tileScreenCenter, createMarkerSpecs, mapImageToDisplay } from "../js/ar-render.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => JSON.parse(readFileSync(join(root, p), "utf8"));
const fixture = read("data/fixture.json");
const refs = read("data/vision.json");

test("投影器把棋盤座標角標映射回影像角標", () => {
  const project = createProjector(fixture.boardCorners, refs);
  for (const [i, expected] of fixture.boardCorners.entries()) {
    const actual = project(refs.cornerReference[i][0], refs.cornerReference[i][1]);
    assert.ok(Math.abs(actual[0] - expected[0]) < 2 && Math.abs(actual[1] - expected[1]) < 2, `角標 ${i} 對位`);
  }
});

test("格位中心投影到影像座標，與棋子宣告中心一致", () => {
  const project = createProjector(fixture.boardCorners, refs);
  const expected = new Map(fixture.pieces.map((p) => [p.tile, p.center]));
  for (const [tile, center] of expected) {
    const actual = tileScreenCenter(tile, project, refs);
    assert.ok(Math.abs(actual[0] - center[0]) < 3 && Math.abs(actual[1] - center[1]) < 3, `格位 ${tile} 投影`);
  }
});

test("缺少角標時投影器回 null，不拋例外", () => {
  assert.equal(createProjector([], refs), null);
  assert.equal(createProjector([[0, 0], [1, 0], [1, 1]], refs), null);
});

test("3D 標記規格：每個棋子只有一個標記，座標來自投影且不修改輸入", () => {
  const project = createProjector(fixture.boardCorners, refs);
  const tiles = [{ id: 10, tile: 7 }, { id: 11, tile: 13 }];
  const before = JSON.stringify(tiles);
  const specs = createMarkerSpecs(tiles, project, refs);
  assert.equal(specs.length, 2);
  assert.deepEqual(specs.map((s) => s.id), [10, 11]);
  assert.ok(specs.every((s) => s.position.length === 2 && s.size > 0));
  assert.equal(JSON.stringify(tiles), before, "不得修改輸入");
});

test("透視變形的角標仍能正確投影格位（非單位單應）", () => {
  const warp = ([x, y]) => [
    (1.1 * x + 0.05 * y + 8) / (0.0003 * x + 0.0002 * y + 1),
    (0.04 * x + 0.95 * y - 6) / (0.0003 * x + 0.0002 * y + 1),
  ];
  const corners = fixture.boardCorners.map(warp);
  const project = createProjector(corners, refs);
  const expected = new Map(fixture.pieces.map((p) => [p.tile, warp(p.center)]));
  for (const [tile, center] of expected) {
    const actual = tileScreenCenter(tile, project, refs);
    assert.ok(Math.abs(actual[0] - center[0]) < 2 && Math.abs(actual[1] - center[1]) < 2, `透視格位 ${tile}`);
  }
});

test("影像座標依 letterbox 轉換到 canvas 顯示盒", () => {
  const p = mapImageToDisplay([640, 520], { srcWidth: 1280, srcHeight: 1040, width: 640, height: 640 });
  assert.deepEqual(p, [320, 320]); // scale 0.5，上下各留 60px
  const identity = mapImageToDisplay([10, 20], null);
  assert.deepEqual(identity, [10, 20]);
});

test("減少動態效果：標記規格標記為非動畫", () => {
  const project = createProjector(fixture.boardCorners, refs);
  const specs = createMarkerSpecs([{ id: 10, tile: 7 }], project, refs, { reducedMotion: true });
  assert.equal(specs[0].animated, false);
  const animated = createMarkerSpecs([{ id: 10, tile: 7 }], project, refs, { reducedMotion: false });
  assert.equal(animated[0].animated, true);
});
