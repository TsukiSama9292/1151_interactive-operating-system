import { describe, expect, test } from "vitest";
import { TILE_ATLAS, atlasCell, atlasLayout } from "../lib/tile-atlas";

describe("格位標籤 atlas 版面", () => {
  test("20 格排成 4×5 的 1024×640 貼圖", () => {
    const layout = atlasLayout(20);
    expect(layout.columns).toBe(4);
    expect(layout.rows).toBe(5);
    expect(layout.width).toBe(4 * TILE_ATLAS.cellWidth);
    expect(layout.height).toBe(5 * TILE_ATLAS.cellHeight);
    expect(layout.width).toBe(1024);
    expect(layout.height).toBe(640);
  });

  test("每個 cell 都在貼圖內、UV 不重疊且 v0 < v1", () => {
    const layout = atlasLayout(20);
    const seen = new Set<string>();
    for (let index = 0; index < 20; index++) {
      const cell = atlasCell(index, layout);
      expect(cell.x).toBeGreaterThanOrEqual(0);
      expect(cell.y).toBeGreaterThanOrEqual(0);
      expect(cell.x + cell.width).toBeLessThanOrEqual(layout.width);
      expect(cell.y + cell.height).toBeLessThanOrEqual(layout.height);
      expect(cell.u0).toBeGreaterThanOrEqual(0);
      expect(cell.u1).toBeLessThanOrEqual(1);
      expect(cell.v0).toBeGreaterThanOrEqual(0);
      expect(cell.v1).toBeLessThanOrEqual(1);
      expect(cell.v0).toBeLessThan(cell.v1);
      const key = `${cell.x},${cell.y}`;
      expect(seen.has(key), `cell ${index} 與其他格重疊`).toBe(false);
      seen.add(key);
    }
  });

  test("非正整數格數或越界索引立即報錯，不默默畫到錯的位置", () => {
    expect(() => atlasLayout(0)).toThrow(/positive integer/);
    expect(() => atlasLayout(1.5)).toThrow(/positive integer/);
    const layout = atlasLayout(3);
    expect(layout.columns).toBe(3);
    expect(layout.rows).toBe(1);
    expect(() => atlasCell(3, layout)).toThrow(/outside/);
    expect(() => atlasCell(-1, layout)).toThrow(/outside/);
  });
});
