// 卡牌圖片清單：與 3D CC0 manifest 分離，允許課堂使用的報導照片、迷因與原創圖。
// UI 只透過此模組查圖，不硬編路徑；缺圖時回 null，由卡面顯示原創替代圖。
import cardAssetsJson from "../data/card-assets.json";
import type { Card } from "./types";

export type CardAssetKind = "press" | "meme" | "screenshot" | "ai-generated" | "original";
export type CardAssetRights = "classroom-use" | "cc0" | "original";

export interface CardAsset {
  id: string;
  cardId: string;
  path: string;
  kind: CardAssetKind;
  title: string;
  credit: string;
  sourceUrl: string;
  publishedAt: string;
  downloadedAt: string;
  rights: CardAssetRights;
  alt: string;
  bytes: number;
  /** 為何使用這張圖（例如公開 repo 改用原創示意），供權利稽核。 */
  note: string;
}

const assets = (cardAssetsJson as unknown as { assets: CardAsset[] }).assets;

export function cardAssetFor(
  imageId: string | null | undefined,
  registry: CardAsset[] = assets,
): CardAsset | null {
  if (!imageId) return null;
  return registry.find((asset) => asset.id === imageId) ?? null;
}

export function cardArt(card: Card, registry: CardAsset[] = assets): CardAsset | null {
  return cardAssetFor(card.imageId, registry);
}
