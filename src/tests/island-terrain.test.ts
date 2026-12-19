import { expect, test } from "vitest";
import { board } from "../lib/data";
import { createBoardSpace } from "../lib/board-space";
import {
  BAY_ANGLE, CAPE_ANGLE, LOOKOUT_CENTER, POND_CENTER, coastRadius, foamBand, islandPathDistance,
  segmentsForQuality, surfaceKindAt, terrainHeight,
} from "../lib/island-terrain";

test("海岸線不規則：有海灣（半徑縮小）與岬角（半徑放大），不是同心圓", () => {
  const base = coastRadius(0);
  expect(coastRadius(BAY_ANGLE)).toBeLessThan(base * 0.92);
  expect(coastRadius(CAPE_ANGLE)).toBeGreaterThan(base * 1.03);
  const radii = Array.from({ length: 36 }, (_, i) => coastRadius((i / 36) * Math.PI * 2));
  expect(Math.max(...radii) - Math.min(...radii)).toBeGreaterThan(0.8);
});

test("中央廣場平坦：plaza 半徑內高度固定，不起伏（低於石廣場頂面 0.075 避免共面閃爍）", () => {
  expect(terrainHeight(0, 0)).toBeCloseTo(0.07, 5);
  expect(terrainHeight(1.2, 0.8)).toBeCloseTo(0.07, 5);
  expect(terrainHeight(-1.5, -1.0)).toBeCloseTo(0.07, 5);
});

test("地形不頂穿棋盤環：20 格站位下方高度不高於格磚底面", () => {
  const space = createBoardSpace(board as never);
  for (const tile of space.tiles) {
    const [x, , z] = tile.position;
    expect(terrainHeight(x, z), `格 ${tile.index}`).toBeLessThanOrEqual(0.03);
  }
});

test("沙丘與階地：環外有起伏、岸邊陡降為斷崖、入水後低於水面", () => {
  // 環外（r≈4.0）至少一處高於草地基準，階地不是平面。
  const dune = terrainHeight(4.0, 0.4);
  expect(dune).toBeGreaterThan(0.1);
  // 往海方向高度單調下降到水面下。
  const coast = coastRadius(0);
  const nearShore = terrainHeight(coast * 0.97, 0);
  const inWater = terrainHeight(coast * 1.15, 0);
  expect(inWater).toBeLessThan(-0.25);
  expect(nearShore).toBeGreaterThan(inWater + 0.2);
});

test("小池塘：池心是局部窪地，表面kind為pond", () => {
  const [px, pz] = POND_CENTER;
  const center = terrainHeight(px, pz);
  const rim = terrainHeight(px - 0.9, pz);
  expect(center).toBeLessThan(rim - 0.08);
  expect(surfaceKindAt(px, pz)).toBe("pond");
});

test("步道：碼頭到廣場的路徑帶判為path，偏離路徑不是path", () => {
  expect(islandPathDistance(0.18, 3.6)).toBeLessThan(0.3);
  expect(surfaceKindAt(0.18, 3.6)).toBe("path");
  expect(surfaceKindAt(2.6, 3.4)).not.toBe("path");
});

test("表面分類：沙灘、草地與廣場依位置分區", () => {
  expect(surfaceKindAt(0, 0)).toBe("plaza");
  const coast = coastRadius(Math.PI);
  expect(surfaceKindAt(-coast * 0.94, 0)).toBe("sand");
  expect(surfaceKindAt(2.2, -2.2)).toBe("grass");
});

test("觀景平台在沙丘高處、浪花帶落在海岸比約 1", () => {
  expect(terrainHeight(LOOKOUT_CENTER[0], LOOKOUT_CENTER[1])).toBeGreaterThan(0.18);
  const coast = coastRadius(0.4);
  expect(foamBand(Math.cos(0.4) * coast, Math.sin(0.4) * coast)).toBe(true);
  expect(foamBand(0, 0)).toBe(false);
});

test("品質級決定網格密度：high>medium>low，且皆為正", () => {
  expect(segmentsForQuality("high")).toBeGreaterThan(segmentsForQuality("medium"));
  expect(segmentsForQuality("medium")).toBeGreaterThan(segmentsForQuality("low"));
  expect(segmentsForQuality("low")).toBeGreaterThan(0);
});

test("高度函式確定性：同輸入同輸出，遠海有下限不無限沉", () => {
  expect(terrainHeight(3.3, -1.7)).toBe(terrainHeight(3.3, -1.7));
  expect(terrainHeight(30, 30)).toBeGreaterThanOrEqual(-0.6);
  expect(Number.isFinite(terrainHeight(-99, 55))).toBe(true);
});
