import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { describe, expect, test } from "vitest";
import {
  ASSET_BUDGET, ASSETS, DRACO_DECODER_PATH, assetUrl, getAsset, publicUrl, totalAssetBytes,
  type AssetEntry,
} from "../lib/assets";

// 素材契約 seam：只讀 manifest、檔案系統與授權清單，不載入 Three.js／WebGL。
const root = process.cwd();
const assetPath = (entry: AssetEntry) => join(root, entry.path);
const KINDS = ["model", "hdri", "texture"];

function gzipBytes(entry: AssetEntry): number {
  return gzipSync(readFileSync(assetPath(entry))).byteLength;
}

describe("assets manifest 契約", () => {
  test("每筆 path 都存在，bytes 與實際檔案大小一致", () => {
    expect(ASSETS.length).toBeGreaterThan(0);
    for (const entry of ASSETS) {
      expect(existsSync(assetPath(entry)), `${entry.id} 的檔案不存在：${entry.path}`).toBe(true);
      expect(statSync(assetPath(entry)).size, `${entry.id} 的 bytes 與實際檔案不符`).toBe(entry.bytes);
    }
  });

  test("id 唯一、kind 合法、授權與來源欄位完整", () => {
    const ids = new Set<string>();
    for (const entry of ASSETS) {
      expect(ids.has(entry.id), `重複的素材 id：${entry.id}`).toBe(false);
      ids.add(entry.id);
      expect(KINDS, `${entry.id} 的 kind 不合法`).toContain(entry.kind);
      expect(entry.author.trim(), `${entry.id} 缺作者`).not.toBe("");
      expect(entry.license, `${entry.id} 必須是 CC0`).toBe("CC0-1.0");
      expect(entry.sourceUrl, `${entry.id} 缺來源 URL`).toMatch(/^https:\/\//);
      expect(entry.downloadedAt, `${entry.id} 下載日期格式錯誤`).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(entry.usage.trim(), `${entry.id} 缺用途說明`).not.toBe("");
      expect(entry.bytes, `${entry.id} 檔案大小必須是正整數`).toBeGreaterThan(0);
    }
  });

  test("檔案格式與副檔名相符：GLB、Radiance HDR、JPEG", () => {
    for (const entry of ASSETS) {
      const buffer = readFileSync(assetPath(entry));
      if (entry.kind === "model") {
        expect(buffer.subarray(0, 4).toString("ascii"), `${entry.id} 不是 GLB`).toBe("glTF");
        expect(buffer.readUInt32LE(4), `${entry.id} 不是 GLB v2`).toBe(2);
        expect(buffer.readUInt32LE(8), `${entry.id} GLB 長度不符`).toBe(buffer.byteLength);
        expect(entry.path.endsWith(".glb"), `${entry.id} 副檔名不是 .glb`).toBe(true);
      } else if (entry.kind === "hdri") {
        expect(buffer.subarray(0, 10).toString("ascii"), `${entry.id} 不是 Radiance HDR`).toBe("#?RADIANCE");
        expect(entry.path.endsWith(".hdr"), `${entry.id} 副檔名不是 .hdr`).toBe(true);
      } else {
        expect(buffer[0], `${entry.id} 不是 JPEG`).toBe(0xff);
        expect(buffer[1], `${entry.id} 不是 JPEG`).toBe(0xd8);
        expect(entry.path.endsWith(".jpg"), `${entry.id} 副檔名不是 .jpg`).toBe(true);
      }
    }
  });

  test("首屏素材 gzip 後 ≤ 8MB，全部素材 ≤ 25MB", () => {
    const firstPaint = ASSETS.filter((entry) => entry.kind !== "hdri");
    const firstPaintBytes = firstPaint.reduce((sum, entry) => sum + gzipBytes(entry), 0);
    expect(firstPaintBytes, "首屏必要傳輸超過 8MB").toBeLessThanOrEqual(ASSET_BUDGET.firstPaintBytes);
    expect(totalAssetBytes(), "manifest bytes 加總與實際檔案不符").toBe(
      ASSETS.reduce((sum, entry) => sum + statSync(assetPath(entry)).size, 0)
    );
    expect(totalAssetBytes()).toBeLessThanOrEqual(ASSET_BUDGET.totalBytes);
    // manifest 的 bytes 是原始大小；總預算也應以原始大小守住上限。
    expect(ASSET_BUDGET.totalBytes).toBe(25 * 1024 * 1024);
    expect(ASSET_BUDGET.firstPaintBytes).toBe(8 * 1024 * 1024);
  });

  test("授權清單逐筆登記 path、作者、來源與下載日期", () => {
    const doc = readFileSync(join(root, "docs/legal/asset-licenses.md"), "utf8");
    for (const entry of ASSETS) {
      expect(doc, `授權清單缺 ${entry.id} 的檔案路徑`).toContain(entry.path);
      expect(doc, `授權清單缺 ${entry.id} 的來源 URL`).toContain(entry.sourceUrl);
      expect(doc, `授權清單缺 ${entry.id} 的作者`).toContain(entry.author);
      expect(doc, `授權清單缺 ${entry.id} 的下載日期`).toContain(entry.downloadedAt);
    }
  });
});

describe("assets 路徑與查詢", () => {
  test("path 是 repo 相對路徑，assetUrl 映射成執行期 /assets/ URL", () => {
    for (const entry of ASSETS) {
      expect(entry.path.startsWith("public/assets/"), `${entry.id} 必須放在 public/assets/`).toBe(true);
      expect(assetUrl(entry.id)).toBe(`/${entry.path.slice("public/".length)}`);
      expect(assetUrl(entry.id).startsWith("/assets/")).toBe(true);
    }
    expect(publicUrl("public/assets/models/library.glb")).toBe("/assets/models/library.glb");
    expect(() => publicUrl("src/data/assets.json")).toThrow(/public/);
  });

  test("getAsset 以 id 查詢；未知 id 立即報錯", () => {
    expect(getAsset("landmark-library").path).toBe("public/assets/models/library.glb");
    expect(() => getAsset("no-such-asset")).toThrow(/no-such-asset/);
  });

  test("Draco 解碼器隨素材進版控，執行期路徑與檔案一致", () => {
    expect(DRACO_DECODER_PATH).toBe("/assets/vendor/draco/");
    for (const file of ["draco_wasm_wrapper.js", "draco_decoder.wasm", "draco_decoder.js"]) {
      expect(existsSync(join(root, "public/assets/vendor/draco", file)), `缺 Draco 檔案 ${file}`).toBe(true);
    }
  });
});
