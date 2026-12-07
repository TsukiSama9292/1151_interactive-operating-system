// 工單 02：CV 定位管線（node --test，使用本機 opencv.js 與合成夾具）
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  createVision,
  classifyMarkers,
  mapToTiles,
  createStabilizer,
  createPipeline,
  tileIndexFromCell,
} from "../js/vision.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const cv = require(join(root, "vendor/opencv.js"));
const fixture = JSON.parse(readFileSync(join(root, "data/fixture.json"), "utf8"));
const refs = JSON.parse(readFileSync(join(root, "data/vision.json"), "utf8"));

async function ready() {
  const deadline = Date.now() + 15000;
  while (typeof cv.aruco_ArucoDetector !== "function") {
    if (Date.now() > deadline) throw new Error("OpenCV.js WASM 初始化逾時");
    await new Promise((r) => setTimeout(r, 20));
  }
}

function loadFixtureMat() {
  const raw = readFileSync(join(root, fixture.gray));
  return cv.matFromArray(fixture.height, fixture.width, cv.CV_8UC1, new Uint8Array(raw));
}

test("標記分類：角標與棋子依 ID 範圍分開", () => {
  const markers = refs.cornerIds.concat(refs.playerIds).map((id) => ({ id, center: [0, 0] }));
  const result = classifyMarkers(markers, refs);
  assert.deepEqual(result.corners.map((m) => m.id), refs.cornerIds);
  assert.deepEqual(result.players.map((m) => m.id), refs.playerIds);
});

test("從合成夾具偵測標記，並映射到正確格位", async () => {
  await ready();
  const vision = createVision(cv, refs);
  const mat = loadFixtureMat();
  const markers = vision.detect(mat);
  assert.ok(markers, "應有偵測結果");
  assert.equal(markers.length, 7);
  const classified = classifyMarkers(markers, refs);
  assert.equal(classified.corners.length, 4);
  const tiles = mapToTiles(classified, refs);
  assert.deepEqual(tiles, [
    { id: 10, tile: 7 },
    { id: 11, tile: 13 },
    { id: 12, tile: 20 },
  ]);
  mat.delete();
});

test("空白影像（無標記）回傳 null，不拋例外", async () => {
  await ready();
  const vision = createVision(cv, refs);
  const blank = new cv.Mat(480, 640, cv.CV_8UC1, new cv.Scalar(255, 255, 255, 255));
  assert.equal(vision.detect(blank), null);
  blank.delete();
});

test("缺角標時 mapToTiles 回傳 null（無法定位棋盤）", () => {
  const players = refs.playerIds.map((id) => ({ id, center: [200, 200] }));
  assert.equal(mapToTiles({ corners: [], players }, refs), null);
});

test("24 格逆映射：外圈 24 格正確，內圈 25 格回 null", () => {
  const ring = (i) =>
    i <= 6 ? [6, i] : i <= 12 ? [12 - i, 6] : i <= 18 ? [0, 18 - i] : [i - 18, 0];
  const expected = new Map();
  for (let i = 0; i < 24; i++) expected.set(ring(i).join(","), i);
  let outer = 0, inner = 0;
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 7; col++) {
      const want = expected.get(`${row},${col}`) ?? null;
      assert.equal(tileIndexFromCell(row, col), want, `cell(${row},${col})`);
      if (want === null) inner++; else outer++;
    }
  }
  assert.equal(outer, 24);
  assert.equal(inner, 25);
});

test("透視變形後仍能正確映射格位", async () => {
  await ready();
  const src = loadFixtureMat();
  // 合成透視：u' = (1.2u + 0.1v + 10) / (0.0004u + 0.0002v + 1)
  const F = [1.2, 0.1, 10, 0.05, 0.9, -20, 0.0004, 0.0002, 1];
  const H = cv.matFromArray(3, 3, cv.CV_64F, F);
  const warped = new cv.Mat();
  cv.warpPerspective(src, warped, H, new cv.Size(src.cols, src.rows));
  const markers = createVision(cv, refs).detect(warped);
  assert.ok(markers, "變形後仍應讀到標記");
  const tiles = mapToTiles(classifyMarkers(markers, refs), refs);
  assert.deepEqual(tiles, [
    { id: 10, tile: 7 },
    { id: 11, tile: 13 },
    { id: 12, tile: 20 },
  ]);
  H.delete();
  warped.delete();
  src.delete();
});

test("管線對夾具連續 N 幀穩定輸出，遮擋棋子／角標時正確降級", async () => {
  await ready();
  const pipeline = createPipeline(cv, refs);
  const mat = loadFixtureMat();
  assert.equal(pipeline.analyze(mat).stable, false);
  assert.equal(pipeline.analyze(mat).stable, false);
  const third = pipeline.analyze(mat);
  assert.equal(third.stable, true);
  assert.deepEqual(third.tiles, [
    { id: 10, tile: 7 },
    { id: 11, tile: 13 },
    { id: 12, tile: 20 },
  ]);

  // 遮住棋子 10 的標記 → .reset 後重新穩定，只剩兩枚且格位正確
  const hiddenPiece = mat.clone();
  cv.rectangle(hiddenPiece, new cv.Point(780, 670), new cv.Point(870, 760), new cv.Scalar(255, 255, 255, 255), -1);
  pipeline.reset();
  assert.equal(pipeline.analyze(hiddenPiece).stable, false);
  assert.equal(pipeline.analyze(hiddenPiece).stable, false);
  const partial = pipeline.analyze(hiddenPiece);
  assert.equal(partial.stable, true);
  assert.deepEqual(partial.tiles, [{ id: 11, tile: 13 }, { id: 12, tile: 20 }]);
  hiddenPiece.delete();

  // 遮住角標 → 定位失敗
  const hiddenCorner = mat.clone();
  cv.rectangle(hiddenCorner, new cv.Point(10, 10), new cv.Point(120, 120), new cv.Scalar(255, 255, 255, 255), -1);
  assert.equal(pipeline.analyze(hiddenCorner), null);
  hiddenCorner.delete();

  // 光線變化：亮度降至 70% 仍可辨識；降至 5% 回傳失敗但不拋錯
  const darker = mat.clone();
  for (let i = 0; i < darker.data.length; i++) darker.data[i] = Math.round(darker.data[i] * 0.7);
  pipeline.reset();
  pipeline.analyze(darker);
  pipeline.analyze(darker);
  const lowLight = pipeline.analyze(darker);
  assert.equal(lowLight.stable, true);
  assert.deepEqual(lowLight.tiles, [
    { id: 10, tile: 7 },
    { id: 11, tile: 13 },
    { id: 12, tile: 20 },
  ]);
  darker.delete();
  const tooDark = mat.clone();
  for (let i = 0; i < tooDark.data.length; i++) tooDark.data[i] = Math.round(tooDark.data[i] * 0.05);
  assert.equal(pipeline.analyze(tooDark), null);
  tooDark.delete();

  pipeline.dispose();
  mat.delete();
});

test("多幀穩定化：連續 N 幀一致才輸出結果", () => {
  const stab = createStabilizer(3);
  const a = [{ id: 10, tile: 7 }];
  const b = [{ id: 10, tile: 13 }];
  assert.equal(stab.push(a), null);
  assert.equal(stab.push(a), null);
  assert.deepEqual(stab.push(a), a);
  assert.equal(stab.push(b), null);
  assert.equal(stab.push(a), null);
  assert.equal(stab.push(a), null);
  assert.deepEqual(stab.push(a), a);
  assert.equal(stab.push(null), null);
});
