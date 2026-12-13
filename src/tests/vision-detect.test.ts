// Vitest：OpenCV 的 ids 可能是 1×N 或 N×1；detect／analyze 必須兩種版面都讀得完。
import { describe, expect, test } from "vitest";
import { createPipeline, createVision } from "../lib/vision";
import { vision as refs } from "../lib/data";

type Layout = "row" | "col";

interface MarkerSpec {
  id: number;
  center: [number, number];
}

function fakeCv(markers: MarkerSpec[], layout: Layout) {
  const ids = markers.map((marker) => marker.id);

  class FakeMat {
    rows: number;
    cols: number;
    constructor(rows = 1, cols = 1) {
      this.rows = rows;
      this.cols = cols;
    }
    intAt(row: number, col: number) {
      return ids[row * this.cols + col];
    }
    total() {
      return this.rows * this.cols;
    }
    delete() {}
  }

  class FakeMatVector {
    size() {
      return ids.length;
    }
    get(index: number) {
      const [cx, cy] = markers[index].center;
      // 四個角點圍成 10×10 方塊，中心正好是 (cx, cy)。
      const data = new Float32Array([
        cx - 5, cy - 5,
        cx + 5, cy - 5,
        cx + 5, cy + 5,
        cx - 5, cy + 5,
      ]);
      return { data, delete() {} };
    }
    delete() {}
  }

  return {
    DICT_4X4_50: 0,
    getPredefinedDictionary: () => ({ delete() {} }),
    aruco_ArucoDetector: class {
      detectMarkers() {}
      delete() {}
    },
    aruco_DetectorParameters: class {},
    aruco_RefineParameters: class {},
    MatVector: FakeMatVector,
    Mat: class extends FakeMat {
      constructor() {
        super(layout === "row" ? 1 : ids.length, layout === "row" ? ids.length : 1);
      }
    },
  };
}

const DETECTED = [
  { id: 2, center: [20, 30] as [number, number] },
  { id: 3, center: [120, 30] as [number, number] },
  { id: 1, center: [220, 30] as [number, number] },
  { id: 0, center: [320, 30] as [number, number] },
  { id: 10, center: [420, 30] as [number, number] },
  { id: 12, center: [520, 30] as [number, number] },
  { id: 11, center: [620, 30] as [number, number] },
];

describe("vision.detect 的 ids 版面", () => {
  for (const layout of ["row", "col"] as const) {
    const label = layout === "row" ? "1×N" : "N×1";
    test(`${label} 讀到全部 7 個標記`, () => {
      const cv = fakeCv(DETECTED, layout);
      const vision = createVision(cv as any, refs);
      const markers = vision.detect({ rows: 10, cols: 10 });
      expect(markers?.map((marker) => marker.id)).toEqual([2, 3, 1, 0, 10, 12, 11]);
      expect(markers?.[0].center).toEqual([20, 30]);
      expect(markers?.[6].center).toEqual([620, 30]);
    });
  }
});

const BOARD_MARKERS: MarkerSpec[] = [
  { id: 0, center: refs.cornerReference[0] as [number, number] },
  { id: 1, center: refs.cornerReference[1] as [number, number] },
  { id: 2, center: refs.cornerReference[2] as [number, number] },
  { id: 3, center: refs.cornerReference[3] as [number, number] },
  // 代表物中心對應新夾具格位：17（右邊）、9（左邊）、2（下邊），由 vision 幾何推得
  { id: 10, center: [refs.boardOrigin[0] + 5.5 * refs.cell, refs.boardOrigin[1] + 2.5 * refs.cell] },
  { id: 11, center: [refs.boardOrigin[0] + 0.5 * refs.cell, refs.boardOrigin[1] + 1.5 * refs.cell] },
  { id: 12, center: [refs.boardOrigin[0] + 3.5 * refs.cell, refs.boardOrigin[1] + 5.5 * refs.cell] },
];

describe.each(["row", "col"] as const)("analyze 在 %s 版面", (layout) => {
  test("回傳代表物數量並映射到格位", () => {
    const cv = fakeCv(BOARD_MARKERS, layout);
    const pipeline = createPipeline(cv as any, refs);
    let result: any = null;
    for (let frame = 0; frame < refs.minStableFrames; frame++) {
      result = pipeline.analyze({ rows: 10, cols: 10 });
    }
    expect(result.players).toBe(3);
    expect(result.markers).toBe(7);
    expect(result.stable).toBe(true);
    expect(result.tiles).toEqual([
      { id: 10, tile: 17 },
      { id: 11, tile: 9 },
      { id: 12, tile: 2 },
    ]);
  });
});

test("有標記但角標不足時仍回傳統計，讓摘要如實顯示", () => {
  // 只有代表物、沒有四角：無法求單應矩陣，但「辨識到幾個標記」仍應看得到。
  const markers = BOARD_MARKERS.filter((marker) => marker.id >= 10);
  const cv = fakeCv(markers, "col");
  const pipeline = createPipeline(cv as any, refs);
  const result = pipeline.analyze({ rows: 10, cols: 10 });
  expect(result).toMatchObject({
    markers: 3,
    players: 3,
    corners: [],
    tiles: [],
    stable: false,
  });
});
