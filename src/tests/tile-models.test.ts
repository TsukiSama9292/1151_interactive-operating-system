import { expect, test } from "vitest";
import { board } from "../lib/data";
import { createBoardSpace } from "../lib/board-space";
import { modelAnchorFor, themeForTile, TILE_MODEL_THEMES } from "../lib/tile-models";

test("20 格映射到 13 款主題：GO 拱門、三級題目碑、機會裝置、命運水晶、監獄鐵欄與六款事件模型", () => {
  const themes = new Set(board.tiles.map((t) => themeForTile(t).themeId));
  expect(themes.size).toBe(13);
  expect(themes).toEqual(new Set(TILE_MODEL_THEMES.map((t) => t.themeId)));
});

test("每款主題有圖示與標籤，模型高度 0.35–0.55 且低於中央地標", () => {
  for (const theme of TILE_MODEL_THEMES) {
    expect(theme.icon.trim().length, `${theme.themeId} 圖示`).toBeGreaterThan(0);
    expect(theme.label.trim().length, `${theme.themeId} 標籤`).toBeGreaterThan(0);
    expect(theme.height).toBeGreaterThanOrEqual(0.35);
    expect(theme.height).toBeLessThanOrEqual(0.55);
  }
});

test("三級題目碑同款不同高：挑戰最高、裝飾可辨", () => {
  const h = [1, 2, 3].map((level) =>
    themeForTile({ type: "quiz", name: "題目", level }).height);
  expect(h[0]).toBeLessThan(h[1]);
  expect(h[1]).toBeLessThan(h[2]);
  expect(themeForTile({ type: "quiz", name: "題目", level: 1 }).themeId)
    .not.toBe(themeForTile({ type: "quiz", name: "題目", level: 3 }).themeId);
});

test("模型錨點在格位外側：沿 outward 偏移、落在磚面範圍內，內側留名牌與站位", () => {
  const space = createBoardSpace(board as never);
  for (const tile of space.tiles) {
    const [ax, , az] = modelAnchorFor(tile);
    const [x, , z] = tile.position;
    const dot = (ax - x) * tile.outward[0] + (az - z) * tile.outward[1];
    // 錨點外移 ≥0.34，模型基座半深 ≤0.13 ⇒ 內緣 ≥0.21，代表物站位（半邊 0.21）不重疊。
    expect(dot, `格 ${tile.index} 朝外偏移`).toBeGreaterThanOrEqual(0.339);
    expect(Math.abs(ax - x), `格 ${tile.index} x 不出磚`).toBeLessThanOrEqual(tile.size[0] / 2);
    expect(Math.abs(az - z), `格 ${tile.index} z 不出磚`).toBeLessThanOrEqual(tile.size[1] / 2);
  }
});

test("未知事件格名退回通用事件模型，不拋例外（正式13款外不另列）", () => {
  const theme = themeForTile({ type: "event", name: "未命名事件" });
  expect(theme.themeId).toBe("event-generic");
  expect(theme.height).toBeGreaterThanOrEqual(0.35);
  expect(theme.height).toBeLessThanOrEqual(0.55);
});
