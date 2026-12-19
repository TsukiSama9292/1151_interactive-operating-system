// Vitest：格位插畫登記與轉檔契約 — 20 格全覆蓋、檔案存在、預算與來源註記。
import { expect, test } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tileArtFor, tileArtPrintSrc, tileArtSrc, type TileArtAsset } from "../lib/tile-art";
import tileArtJson from "../data/tile-art.json";
import boardJson from "../data/board.json";

const tiles = (tileArtJson as unknown as { tiles: TileArtAsset[] }).tiles;
const boardTiles = (boardJson as unknown as { tiles: { index: number }[] }).tiles;

test("登記覆蓋全部 20 格且 index 不重複、不缺漏", () => {
  expect(tiles).toHaveLength(20);
  expect(tiles.map((t) => t.tileIndex).sort((a, b) => a - b)).toEqual(
    Array.from({ length: 20 }, (_, i) => i),
  );
  expect(new Set(tiles.map((t) => t.id)).size).toBe(20);
  expect(tiles.map((t) => t.tileIndex).sort((a, b) => a - b)).toEqual(
    boardTiles.map((t) => t.index),
  );
});

test("tileArtFor／Src 以 tileIndex 查找，查無回 null", () => {
  expect(tileArtFor(0)?.id).toBe("tile-00");
  expect(tileArtSrc(19)).toBe("/assets/tiles/tile-19.webp");
  expect(tileArtPrintSrc(5)).toBe("/assets/tiles/print/tile-05.jpg");
  expect(tileArtFor(99)).toBeNull();
  expect(tileArtSrc(-1)).toBeNull();
  const injected: TileArtAsset[] = [
    { tileIndex: 3, id: "tile-x", sourceFile: "x.PNG", path: "/x.webp", printPath: "/x.jpg", kind: "tile-art", credit: "c", sourceNote: "s", rights: "original", alt: "a", bytes: 1, printBytes: 1 },
  ];
  expect(tileArtFor(3, injected)?.id).toBe("tile-x");
  expect(tileArtFor(4, injected)).toBeNull();
});

test("每筆登記：專案原創、來源註記含原檔名、runtime 與列印檔存在且 bytes 一致", () => {
  let total = 0;
  for (const asset of tiles) {
    expect(asset.kind, `${asset.id} kind`).toBe("tile-art");
    expect(asset.rights, `${asset.id} rights`).toBe("original");
    expect(asset.credit, `${asset.id} credit`).toContain("專案原創");
    expect(asset.sourceNote, `${asset.id} sourceNote`).toMatch(/^使用者提供 地圖\.zip .+\.PNG$/);
    expect(asset.alt.trim().length, `${asset.id} alt`).toBeGreaterThan(0);

    const runtime = join(process.cwd(), "public", asset.path);
    const print = join(process.cwd(), "public", asset.printPath);
    expect(existsSync(runtime), `${asset.id} runtime 檔案缺失`).toBe(true);
    expect(existsSync(print), `${asset.id} 列印檔案缺失`).toBe(true);
    const runtimeBytes = readFileSync(runtime).length;
    expect(runtimeBytes, `${asset.id} bytes 與檔案不符`).toBe(asset.bytes);
    expect(runtimeBytes, `${asset.id} 超過 300KB`).toBeLessThanOrEqual(300 * 1024);
    expect(readFileSync(print).length, `${asset.id} printBytes 與檔案不符`).toBe(asset.printBytes);
    total += runtimeBytes;
  }
  expect(total, "runtime 總量超過 6MB").toBeLessThanOrEqual(6 * 1024 * 1024);
});

// 獨立真源：spec §C 映射表（index -> 地圖.zip 原檔名）。錯映射時此表會先紅。
const EXPECTED_SOURCE_FILES: Record<number, string> = {
  0: "未命名的作品 9.PNG",
  1: "IMG_0653.PNG",
  2: "未命名的作品 4.PNG",
  3: "IMG_0656.PNG",
  4: "未命名的作品 5.PNG",
  5: "未命名的作品 2.PNG",
  6: "IMG_0654.PNG",
  7: "未命名的作品 7.PNG",
  8: "IMG_0657.PNG",
  9: "IMG_0660.PNG",
  10: "未命名的作品 10.PNG",
  11: "未命名的作品 3.PNG",
  12: "IMG_0658.PNG",
  13: "IMG_0655.PNG",
  14: "未命名的作品 6.PNG",
  15: "未命名的作品.PNG",
  16: "IMG_0661.PNG",
  17: "未命名的作品 8.PNG",
  18: "IMG_0659.PNG",
  19: "IMG_0662.PNG",
};

function webpSize(buf: Buffer): { width: number; height: number } {
  const chunk = buf.toString("ascii", 12, 16);
  if (chunk === "VP8X") return { width: buf.readUIntLE(24, 3) + 1, height: buf.readUIntLE(27, 3) + 1 };
  if (chunk === "VP8 ") return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
  if (chunk === "VP8L") {
    const bits = buf.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  throw new Error("無法解析 WebP 尺寸");
}

function jpegLongEdge(buf: Buffer): number {
  let i = 2;
  while (i < buf.length - 9) {
    if (buf[i] !== 0xff) { i += 1; continue; }
    const marker = buf[i + 1];
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return Math.max(buf.readUInt16BE(i + 7), buf.readUInt16BE(i + 5));
    }
    i += 2 + buf.readUInt16BE(i + 2);
  }
  throw new Error("無法解析 JPEG 尺寸");
}

test("映射與 spec §C 一致：sourceFile 逐格相符、無重複指向，runtime ≤1024、列印為原圖 2048", () => {
  for (const asset of tiles) {
    expect(asset.sourceFile, `tile ${asset.tileIndex} 映射`).toBe(EXPECTED_SOURCE_FILES[asset.tileIndex]);
    expect(asset.sourceNote.endsWith(asset.sourceFile), `tile ${asset.tileIndex} sourceNote`).toBe(true);
    const runtime = readFileSync(join(process.cwd(), "public", asset.path));
    expect(Math.max(webpSize(runtime).width, webpSize(runtime).height), `${asset.id} runtime 長邊`).toBeLessThanOrEqual(1024);
    const print = readFileSync(join(process.cwd(), "public", asset.printPath));
    expect(jpegLongEdge(print), `${asset.id} 列印長邊應為原圖解析度`).toBeGreaterThanOrEqual(2048);
  }
  expect(new Set(tiles.map((t) => t.sourceFile)).size, "原檔名不可重複指向").toBe(20);
});

test("原始 zip 不進版控：.gitignore 同時忽略兩份來源 zip", () => {
  const gitignore = readFileSync(join(process.cwd(), ".gitignore"), "utf8");
  expect(gitignore).toContain("finish.zip");
  expect(gitignore).toContain("地圖.zip");
});
