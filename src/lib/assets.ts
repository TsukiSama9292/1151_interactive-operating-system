// 3D 素材 manifest 的唯一讀取層：純資料，不碰 Three.js／DOM，可在 Node 測試。
// 程式一律以 id 取素材，路徑集中在 assets.json，不在場景程式硬編檔名。
import manifest from "../data/assets.json";

export type AssetKind = "model" | "hdri" | "texture";

export interface AssetEntry {
  id: string;
  kind: AssetKind;
  /** repo 相對路徑（含 public/）；契約測試會確認檔案存在。 */
  path: string;
  author: string;
  license: string;
  sourceUrl: string;
  downloadedAt: string;
  bytes: number;
  usage: string;
}

export interface AssetBudget {
  /** 首屏必要傳輸（gzip）；HDRI 由工單 15 的 IBL 載入，不計入首屏。 */
  firstPaintBytes: number;
  totalBytes: number;
}

export const ASSET_BUDGET: Readonly<AssetBudget> = Object.freeze({ ...manifest.budget });

export const ASSETS: readonly AssetEntry[] = Object.freeze(
  manifest.assets.map((entry) => Object.freeze({ ...entry, kind: entry.kind as AssetKind }))
);

const byId = new Map(ASSETS.map((entry) => [entry.id, entry]));

export function getAsset(id: string): AssetEntry {
  const entry = byId.get(id);
  if (!entry) throw new Error(`unknown asset id: ${id}`);
  return entry;
}

/** repo 相對路徑 → 瀏覽器執行期 URL；public/ 由 Next.js 靜態服務映射到根目錄。 */
export function publicUrl(repoPath: string): string {
  if (!repoPath.startsWith("public/")) {
    throw new Error(`asset path must live under public/: ${repoPath}`);
  }
  return `/${repoPath.slice("public/".length)}`;
}

export function assetUrl(id: string): string {
  return publicUrl(getAsset(id).path);
}

export function totalAssetBytes(entries: readonly AssetEntry[] = ASSETS): number {
  return entries.reduce((sum, entry) => sum + entry.bytes, 0);
}

/** Draco 解碼器是 three.js 附帶的執行期檔案，與模型一起進版控以確保離線可跑。 */
export const DRACO_DECODER_PATH = `${publicUrl("public/assets/vendor/draco")}/`;
