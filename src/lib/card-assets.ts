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
  /** 可查證來源 URL；無可查證 URL 時以 sourceNote 代替，不得捏造。 */
  sourceUrl?: string;
  /** 無可查證 URL 時的來源註記（例如使用者提供的 zip 與編號）。 */
  sourceNote?: string;
  rights: CardAssetRights;
  alt: string;
  bytes: number;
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
