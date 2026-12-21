// Vitest：整張棋盤地圖登記契約 — 20 格縮圖、檔案存在、格界與原圖範圍。
import { expect, test } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { BOARD_MAP, boardDirectionArrows, boardTileThumbSrc } from "../lib/board-map";

test("登記包含整圖與 20 格縮圖，索引 0..19 不缺漏", () => {
  expect(BOARD_MAP.webPath).toBe("/assets/board-map.webp");
  expect(BOARD_MAP.printPath).toBe("/assets/board-map-print.jpg");
  expect(BOARD_MAP.tiles).toHaveLength(20);
  expect(BOARD_MAP.tiles.map((t) => t.tileIndex).sort((a, b) => a - b)).toEqual(
    Array.from({ length: 20 }, (_, i) => i),
  );
  for (let i = 0; i < 20; i++) {
    expect(boardTileThumbSrc(i), `格 ${i} 縮圖`).toBe(`/assets/tiles/board-tile-${String(i).padStart(2, "0")}.webp`);
  }
  expect(boardTileThumbSrc(99)).toBeNull();
});

test("所有登記檔案存在且 bytes 與檔案一致，單張與總量在預算內", () => {
  const files = [
    { path: BOARD_MAP.webPath, bytes: BOARD_MAP.webBytes },
    { path: BOARD_MAP.printPath, bytes: BOARD_MAP.printBytes },
    ...BOARD_MAP.tiles.map((t) => ({ path: t.path, bytes: t.bytes })),
  ];
  let total = 0;
  for (const file of files) {
    const disk = join(process.cwd(), "public", file.path);
    expect(existsSync(disk), `${file.path} 應存在`).toBe(true);
    const size = readFileSync(disk).length;
    expect(size, `${file.path} bytes 與檔案不符`).toBe(file.bytes);
    total += size;
  }
  expect(total).toBeLessThanOrEqual(8 * 1024 * 1024);
});

test("格界：棋盤外框涵蓋全部格矩形，每格在外框內且寬高為正", () => {
  const [x0, y0, x1, y1] = BOARD_MAP.boardRect;
  expect(x1).toBeGreaterThan(x0);
  expect(y1).toBeGreaterThan(y0);
  for (let i = 0; i < 20; i++) {
    const rect = BOARD_MAP.cellRects[String(i)];
    expect(rect, `格 ${i} 矩形`).toBeTruthy();
    const [cx0, cy0, cx1, cy1] = rect;
    expect(cx0).toBeGreaterThanOrEqual(x0);
    expect(cy0).toBeGreaterThanOrEqual(y0);
    expect(cx1).toBeLessThanOrEqual(x1);
    expect(cy1).toBeLessThanOrEqual(y1);
    expect(cx1).toBeGreaterThan(cx0);
    expect(cy1).toBeGreaterThan(cy0);
  }
});

test("原始地圖不進版控：.gitignore 排除 board-map.jpg", () => {
  const gitignore = readFileSync(join(process.cwd(), ".gitignore"), "utf8");
  expect(gitignore).toContain("board-map.jpg");
});

test("方向箭頭：只有起點下方一點點的一個向左小箭頭，其餘格位不畫箭頭", () => {
  const arrows = boardDirectionArrows();
  expect(arrows).toHaveLength(1);
  const start = arrows[0];
  const [bx0, by0] = BOARD_MAP.boardRect;
  const r0 = BOARD_MAP.cellRects["0"];
  expect(start.start).toBe(true);
  expect(start.from).toBe(0);
  expect(start.to).toBe(1);
  expect(start.angle).toBe(180);
  // 置於起點格正下方一點點：x 為起點格中心，y 略大於起點格下緣（相對座標）。
  expect(start.x).toBe((r0[0] + r0[2]) / 2 - bx0);
  expect(start.y).toBeGreaterThan(r0[3] - by0);
  expect(start.y).toBeLessThan(r0[3] - by0 + 80);
});
