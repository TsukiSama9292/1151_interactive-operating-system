// Vitest：卡牌圖片查詢（工單 01）— 純函式、manifest 與 3D 素材分離。
import { expect, test } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { cardAssetFor, cardArt, type CardAsset } from "../lib/card-assets";
import cardAssetsJson from "../data/card-assets.json";
import type { Card } from "../lib/types";

const sample: CardAsset = {
  id: "img-sample",
  cardId: "card-sample",
  path: "/assets/cards/sample.jpg",
  kind: "press",
  title: "範例",
  credit: "範例來源",
  sourceUrl: "https://example.com/source",
  publishedAt: "2023-01",
  downloadedAt: "2026-12-16",
  rights: "classroom-use",
  alt: "範例圖片",
  bytes: 1234,
};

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
  for (const asset of assets) {
    expect(asset.path.startsWith("/"), `${asset.id} 路徑需為 public 絕對路徑`).toBe(true);
    expect(existsSync(join(process.cwd(), "public", asset.path)), `${asset.id} 檔案缺失`).toBe(true);
  }
});
