import { expect, test } from "vitest";
import { terrainGroupAt } from "../lib/island-terrain";
import {
  SURFACE_TEXTURE_SIZE, generateDetailTexture, generateNormalTexture, type SurfaceTextureKind,
} from "../lib/surface-textures";

const KINDS: SurfaceTextureKind[] = ["grass", "sand", "rock"];

test("程序化貼圖確定性：同種子同輸出、不同kind不同種子序列", () => {
  const a = generateDetailTexture("grass");
  const b = generateDetailTexture("grass");
  expect(a.data).toEqual(b.data);
  expect(a.size).toBe(SURFACE_TEXTURE_SIZE);
  expect(a.data.length).toBe(SURFACE_TEXTURE_SIZE * SURFACE_TEXTURE_SIZE * 4);
  const rock = generateDetailTexture("rock");
  expect(rock.data).not.toEqual(a.data);
});

test("貼圖可平鋪：左右／上下邊界像素連續（wrap 無縫）", () => {
  for (const kind of KINDS) {
    const { size, data } = generateDetailTexture(kind);
    const px = (x: number, y: number) => data[((y % size) * size + (x % size)) * 4];
    // 週期雜訊讓跨邊界相鄰差與圖內一般相鄰差同量級（接縫不突變），x/y 兩軸都驗。
    let seamH = 0;
    let seamV = 0;
    let inner = 0;
    for (let i = 0; i < size; i += 7) {
      seamH += Math.abs(px(size - 1, i) - px(0, i));
      seamV += Math.abs(px(i, size - 1) - px(i, 0));
      inner += Math.abs(px(size - 2, i) - px(size - 1, i)) + Math.abs(px(i, size - 2) - px(i, size - 1));
    }
    expect(seamH, `${kind} 橫向接縫差`).toBeLessThanOrEqual(inner + 2);
    expect(seamV, `${kind} 縱向接縫差`).toBeLessThanOrEqual(inner + 2);
  }
});

test("法線貼圖：中央像素指向 +z（藍通道高），數值範圍合法", () => {
  const { data } = generateNormalTexture("grass");
  const size = SURFACE_TEXTURE_SIZE;
  const idx = ((size / 2) * size + size / 2) * 4;
  expect(data[idx + 2]).toBeGreaterThan(200); // B=法線 z 分量偏高
  for (let i = 0; i < data.length; i += 4) {
    expect(data[i]).toBeLessThanOrEqual(255);
    expect(data[i + 3]).toBe(255);
  }
});

test("草地與岩石貼圖統計不同：岩石有層理（行平均方差較大）", () => {
  const rowVariance = (kind: SurfaceTextureKind) => {
    const { size, data } = generateDetailTexture(kind);
    const means: number[] = [];
    for (let y = 0; y < size; y++) {
      let sum = 0;
      for (let x = 0; x < size; x++) sum += data[(y * size + x) * 4];
      means.push(sum / size);
    }
    const avg = means.reduce((a, b) => a + b, 0) / size;
    return means.reduce((a, m) => a + (m - avg) ** 2, 0) / size;
  };
  expect(rowVariance("rock")).toBeGreaterThan(rowVariance("grass"));
});

test("地形分組：草地／沙灘／岩石（含路徑與廣場歸岩石組、池塘歸沙組）", () => {
  expect(terrainGroupAt(2.2, -2.2)).toBe("grass");
  expect(terrainGroupAt(-4.4, 0)).toBe("sand");
  expect(terrainGroupAt(0, 0)).toBe("rock");
  expect(terrainGroupAt(0.18, 3.6)).toBe("rock");
});
