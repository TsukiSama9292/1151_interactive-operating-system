// Vitest：CV 定位管線純函式測試（由 prototype/tests/vision 移植）
// golden 為夾具宣告的參考偵測值；真實 ArUco 辨識在 Playwright E2E 驗證。
import { test } from "vitest";
import assert from "node:assert/strict";
import {
  homography,
  classifyMarkers,
  mapToTiles,
  createStabilizer,
  tileIndexFromCell,
} from "../lib/vision";
import { fixtureDetection as golden, vision as refs } from "../lib/data";
const markers = () => golden.ids.map((id: number, i: number) => ({ id, center: golden.centers[i] }));

test("標記分類：角標與代表物依 ID 範圍分開", () => {
  const result = classifyMarkers(markers(), refs);
  assert.deepEqual(result.corners.map((m: any) => m.id), refs.cornerIds);
  assert.deepEqual(result.players.map((m: any) => m.id), [10, 11, 12]);
});

test("從golden標記映射到正確格位", () => {
  const tiles = mapToTiles(classifyMarkers(markers(), refs), refs);
  assert.deepEqual(tiles, [
    { id: 10, tile: 17 },
    { id: 11, tile: 9 },
    { id: 12, tile: 2 },
  ]);
});

test("無標記或缺角標時回傳 null", () => {
  assert.equal(mapToTiles(classifyMarkers([], refs), refs), null);
  const onlyPlayers = markers().filter((m: any) => m.id >= 10);
  assert.equal(mapToTiles(classifyMarkers(onlyPlayers, refs), refs), null);
});

test("20 格逆映射：6x6 外圈 20 格正確（含四角），內圈 16 格回 null", () => {
  const ring = (i: number) =>
    i <= 5 ? [5, 5 - i] : i <= 10 ? [10 - i, 0] : i <= 15 ? [0, i - 10] : [i - 15, 5];
  const expected = new Map<string, number>();
  for (let i = 0; i < 20; i++) expected.set(ring(i).join(","), i);
  let outer = 0, inner = 0;
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 6; col++) {
      assert.equal(tileIndexFromCell(row, col), expected.get(`${row},${col}`) ?? null);
      if (expected.has(`${row},${col}`)) outer++; else inner++;
    }
  }
  assert.equal(outer, 20);
  assert.equal(inner, 16);
  // 越界與四角抽查
  assert.equal(tileIndexFromCell(5, 5), 0);
  assert.equal(tileIndexFromCell(5, 0), 5);
  assert.equal(tileIndexFromCell(0, 0), 10);
  assert.equal(tileIndexFromCell(0, 5), 15);
  assert.equal(tileIndexFromCell(6, 0), null);
  assert.equal(tileIndexFromCell(-1, 3), null);
});

test("透視變形後仍能正確映射格位（非單位單應）", () => {
  const F = [1.2, 0.1, 10, 0.05, 0.9, -20, 0.0004, 0.0002, 1];
  const warp = ([x, y]: number[]) => {
    const w = F[6] * x + F[7] * y + 1;
    return [(F[0] * x + F[1] * y + F[2]) / w, (F[3] * x + F[4] * y + F[5]) / w];
  };
  const warped = markers().map((m: any) => ({ id: m.id, center: warp(m.center) }));
  const tiles = mapToTiles(classifyMarkers(warped, refs), refs);
  assert.deepEqual(tiles, [
    { id: 10, tile: 17 },
    { id: 11, tile: 9 },
    { id: 12, tile: 2 },
  ]);
});

test("單應矩陣求解：4 組對應可還原", () => {
  const source = [[0, 0], [10, 0], [10, 10], [0, 10]];
  const dest = [[5, 5], [15, 6], [16, 16], [6, 15]];
  const H = homography(source, dest)!;
  assert.ok(H && H.length === 8);
  for (const [i, p] of source.entries()) {
    const w = H[6] * p[0] + H[7] * p[1] + 1;
    const x = (H[0] * p[0] + H[1] * p[1] + H[2]) / w;
    const y = (H[3] * p[0] + H[4] * p[1] + H[5]) / w;
    assert.ok(Math.abs(x - dest[i][0]) < 1e-6 && Math.abs(y - dest[i][1]) < 1e-6);
  }
});

test("遮擋代表物／角標時映射結果正確降級", () => {
  const withoutPiece = markers().filter((m: any) => m.id !== 10);
  assert.deepEqual(mapToTiles(classifyMarkers(withoutPiece, refs), refs), [
    { id: 11, tile: 9 },
    { id: 12, tile: 2 },
  ]);
  const withoutCorner = markers().filter((m: any) => m.id !== 0);
  assert.equal(mapToTiles(classifyMarkers(withoutCorner, refs), refs), null);
});

test("夾具由單應映射涵蓋四邊各一格（上邊以角標參考點補驗）", () => {
  // 夾具代表物在下邊(2)、左邊(9)、右邊(17)；上邊以棋盤座標 (origin + 3.5cell, origin + 0.5cell)
  // 經同一單應映射驗證落到格 13（上邊）。
  const tiles = mapToTiles(classifyMarkers(markers(), refs), refs)!;
  const byId = new Map(tiles.map((t: any) => [t.id, t.tile]));
  assert.equal(byId.get(12), 2);   // 下邊
  assert.equal(byId.get(11), 9);   // 左邊
  assert.equal(byId.get(10), 17);  // 右邊
  // 上邊：構造一枚假代表物在上邊格 13 中心（棋盤座標），以互逆單應投到影像座標
  const cornerCenters = refs.cornerIds.map((id: number) => markers().find((m: any) => m.id === id)!.center);
  const H = homography(refs.cornerReference, cornerCenters)!; // 棋盤 → 影像
  const topCenterBoard = [refs.boardOrigin[0] + 3.5 * refs.cell, refs.boardOrigin[1] + 0.5 * refs.cell];
  const w = H[6] * topCenterBoard[0] + H[7] * topCenterBoard[1] + 1;
  const topCenterImage = [
    (H[0] * topCenterBoard[0] + H[1] * topCenterBoard[1] + H[2]) / w,
    (H[3] * topCenterBoard[0] + H[4] * topCenterBoard[1] + H[5]) / w,
  ];
  const withTop = mapToTiles(
    classifyMarkers([...markers(), { id: 13, center: topCenterImage }], refs),
    refs
  )!;
  assert.equal(new Map(withTop.map((t: any) => [t.id, t.tile])).get(13), 13);
});

test("光線／尺度變化（中心等比縮放平移）不影響格位映射", () => {
  const changed = markers().map((m: any) => ({
    id: m.id,
    center: [m.center[0] * 0.92 + 10, m.center[1] * 0.92 - 8],
  }));
  assert.deepEqual(mapToTiles(classifyMarkers(changed, refs), refs), [
    { id: 10, tile: 17 },
    { id: 11, tile: 9 },
    { id: 12, tile: 2 },
  ]);
});

test("多幀穩定化：連續 N 幀一致才輸出結果", () => {
  const stab = createStabilizer(3);
  const a = [{ id: 10, tile: 17 }];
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
