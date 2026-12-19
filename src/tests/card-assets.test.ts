// Vitest：卡牌圖片查詢與 manifest 契約 — 與 3D CC0 素材分離，缺圖時由 UI 顯示替代圖。
import { expect, test } from "vitest";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { cardAssetFor, cardArt, type CardAsset } from "../lib/card-assets";
import cardAssetsJson from "../data/card-assets.json";
import cardsJson from "../data/cards.json";
import type { Card } from "../lib/types";

const sample: CardAsset = {
  id: "img-sample",
  cardId: "card-sample",
  path: "/assets/cards/sample.jpg",
  kind: "press",
  title: "範例",
  credit: "範例來源",
  sourceUrl: "https://example.com/source",
  rights: "classroom-use",
  alt: "範例圖片",
  bytes: 1234,
};

// 依副檔名讀取寬高：目前卡圖是 SVG，但未來換成報導照片（PNG／JPEG）時契約仍可運作。
function imageSize(file: string): { width: number; height: number } {
  const buf = readFileSync(file);
  const ext = file.split(".").pop()?.toLowerCase();
  if (ext === "svg") {
    const head = buf.toString("utf8", 0, Math.min(buf.length, 2000));
    return {
      width: Number(head.match(/\bwidth="(\d+(?:\.\d+)?)"/)?.[1]),
      height: Number(head.match(/\bheight="(\d+(?:\.\d+)?)"/)?.[1]),
    };
  }
  if (ext === "png") {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (ext === "jpg" || ext === "jpeg") {
    let i = 2;
    while (i < buf.length - 9) {
      if (buf[i] !== 0xff) { i += 1; continue; }
      const marker = buf[i + 1];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
      }
      i += 2 + buf.readUInt16BE(i + 2);
    }
  }
  if (ext === "webp") {
    const chunk = buf.toString("ascii", 12, 16);
    if (chunk === "VP8X") {
      return { width: buf.readUIntLE(24, 3) + 1, height: buf.readUIntLE(27, 3) + 1 };
    }
    if (chunk === "VP8 ") {
      return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
    }
    if (chunk === "VP8L") {
      const bits = buf.readUInt32LE(21);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
  }
  throw new Error(`無法解析圖片尺寸：${file}`);
}

test("imageId 為 null／空字串／查無登記時回 null", () => {
  expect(cardAssetFor(null, [sample])).toBeNull();
  expect(cardAssetFor("", [sample])).toBeNull();
  expect(cardAssetFor("missing", [sample])).toBeNull();
});

test("查到登記時回完整素材，cardArt 以卡片的 imageId 查找", () => {
  expect(cardAssetFor("img-sample", [sample])).toEqual(sample);
  const card = { imageId: "img-sample" } as unknown as Card;
  expect(cardArt(card, [sample])).toEqual(sample);
});

test("正式 manifest 的 id 不重複，且登記的檔案都存在", () => {
  const assets = (cardAssetsJson as unknown as { assets: CardAsset[] }).assets;
  expect(new Set(assets.map((asset) => asset.id)).size).toBe(assets.length);
  // 21 張迷因卡與 21 筆卡圖一對一，避免孤兒素材或漏登記。
  expect(assets).toHaveLength(21);
  const cardIds = new Set((cardsJson as unknown as { cards: Card[] }).cards.map((c) => c.id));
  expect(new Set(assets.map((asset) => asset.cardId))).toEqual(cardIds);
  for (const asset of assets) {
    expect(asset.path.startsWith("/"), `${asset.id} 路徑需為 public 絕對路徑`).toBe(true);
    expect(existsSync(join(process.cwd(), "public", asset.path)), `${asset.id} 檔案缺失`).toBe(true);
  }
});

test("卡牌圖片契約：欄位完整、bytes 與檔案一致、單張 ≤300KB、長邊 ≤1200", () => {
  const assets = (cardAssetsJson as unknown as { assets: CardAsset[] }).assets;
  const cardIds = new Set((cardsJson as unknown as { cards: Card[] }).cards.map((c) => c.id));
  const kinds = new Set(["press", "meme", "screenshot", "ai-generated", "original"]);
  const rights = new Set(["classroom-use", "cc0", "original"]);
  let total = 0;

  for (const asset of assets) {
    expect(cardIds.has(asset.cardId), `${asset.id} cardId 對不到卡片`).toBe(true);
    expect(kinds.has(asset.kind), `${asset.id} 未知圖片類型 ${asset.kind}`).toBe(true);
    expect(rights.has(asset.rights), `${asset.id} 未填合法 rights`).toBe(true);
    for (const field of ["title", "credit", "alt"] as const) {
      expect(String(asset[field]).trim().length, `${asset.id} ${field} 為空`).toBeGreaterThan(0);
    }
    // 來源必須可追溯：合法 URL 或 sourceNote 至少其一（迷因卡用 sourceNote，不得捏造 URL）。
    const hasUrl = typeof asset.sourceUrl === "string" && /^https?:\/\//.test(asset.sourceUrl);
    const hasNote = typeof asset.sourceNote === "string" && asset.sourceNote.trim().length > 0;
    expect(hasUrl || hasNote, `${asset.id} 缺來源 URL 與 sourceNote`).toBe(true);

    const file = join(process.cwd(), "public", asset.path);
    const stat = statSync(file);
    expect(stat.size, `${asset.id} bytes 與檔案不符`).toBe(asset.bytes);
    expect(stat.size, `${asset.id} 超過 300KB`).toBeLessThanOrEqual(300 * 1024);
    total += stat.size;

    const { width, height } = imageSize(file);
    expect(width, `${asset.id} 缺圖片寬度`).toBeGreaterThan(0);
    expect(height, `${asset.id} 缺圖片高度`).toBeGreaterThan(0);
    expect(Math.max(width, height), `${asset.id} 長邊超過 1200`).toBeLessThanOrEqual(1200);
  }
  expect(total, "卡牌圖片總量超過 12MB").toBeLessThanOrEqual(12 * 1024 * 1024);
});
