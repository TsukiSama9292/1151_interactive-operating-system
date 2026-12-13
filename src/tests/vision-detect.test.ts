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

// 原始影格缺角標時，detect() 必須放大＋雙邊濾波重試一次；四角齊全則不重試。
function retryCv(passes: MarkerSpec[][], { filter = true, resize = true } = {}) {
  let pass = -1;
  const current = () => passes[Math.min(Math.max(pass, 0), passes.length - 1)];

  class FakeMat {
    rows = 1;
    cols = 1;
    total() {
      return current().length;
    }
    intAt(row: number, col: number) {
      return current()[row * current().length + col].id;
    }
    delete() {}
  }

  class FakeMatVector {
    get(index: number) {
      const [cx, cy] = current()[index].center;
      return {
        data: new Float32Array([cx - 5, cy - 5, cx + 5, cy - 5, cx + 5, cy + 5, cx - 5, cy + 5]),
        delete() {},
      };
    }
    delete() {}
  }

  const calls = { bilateral: [] as number[], resize: [] as number[][] };
  const deletes = { detector: 0, params: 0, refine: 0, dict: 0 };
  const refineArgs: number[][] = [];
  const cv: any = {
    DICT_4X4_50: 0,
    INTER_CUBIC: 2,
    Size: class {
      width: number;
      height: number;
      constructor(width: number, height: number) {
        this.width = width;
        this.height = height;
      }
    },
    getPredefinedDictionary: () => ({
      delete() {
        deletes.dict++;
      },
    }),
    aruco_ArucoDetector: class {
      detectMarkers() {
        pass++;
      }
      delete() {
        deletes.detector++;
      }
    },
    aruco_DetectorParameters: class {
      delete() {
        deletes.params++;
      }
    },
    aruco_RefineParameters: class {
      constructor(minRepDistance: number, errorCorrectionRate: number, checkAllOrders: boolean) {
        refineArgs.push([minRepDistance, errorCorrectionRate, Number(checkAllOrders)]);
      }
      delete() {
        deletes.refine++;
      }
    },
    MatVector: FakeMatVector,
    Mat: FakeMat,
  };
  if (filter) {
    cv.bilateralFilter = (_src: any, _dst: any, d: number) => calls.bilateral.push(d);
  }
  if (resize) {
    cv.resize = (_src: any, _dst: any, size: any) => calls.resize.push([size.width, size.height]);
  }
  return { cv, calls, deletes, refineArgs };
}

const ONLY_PLAYERS = BOARD_MARKERS.filter((marker) => marker.id >= 10);
const THREE_CORNERS = BOARD_MARKERS.filter((marker) => marker.id !== 0);

test("缺角標時放大並用雙邊濾波重試，座標縮回原尺寸", () => {
  const upscaled = BOARD_MARKERS.map((marker) => ({
    ...marker,
    center: [marker.center[0] * 1.3, marker.center[1] * 1.3] as [number, number],
  }));
  const { cv, calls } = retryCv([THREE_CORNERS, upscaled]);
  const vision = createVision(cv, refs);
  const markers = vision.detect({ rows: 10, cols: 10 });
  expect(markers?.map((marker) => marker.id)).toEqual(BOARD_MARKERS.map((marker) => marker.id));
  expect(markers?.[0].center[0]).toBeCloseTo(BOARD_MARKERS[0].center[0]);
  expect(markers?.[0].center[1]).toBeCloseTo(BOARD_MARKERS[0].center[1]);
  expect(calls.bilateral).toEqual([8]);
  expect(calls.resize).toEqual([[13, 13]]);
});

test("四角齊全時不放大、不濾波（節省每幀成本）", () => {
  const { cv, calls } = retryCv([BOARD_MARKERS]);
  const vision = createVision(cv, refs);
  const markers = vision.detect({ rows: 10, cols: 10 });
  expect(markers).toHaveLength(BOARD_MARKERS.length);
  expect(calls.bilateral).toEqual([]);
  expect(calls.resize).toEqual([]);
});

test("OpenCV 缺少濾波或縮放時保留原始結果，不讓整幀失敗", () => {
  const { cv } = retryCv([ONLY_PLAYERS], { filter: false });
  const vision = createVision(cv, refs);
  const markers = vision.detect({ rows: 10, cols: 10 });
  expect(markers?.map((marker) => marker.id)).toEqual(ONLY_PLAYERS.map((marker) => marker.id));
});

test("重試過程拋錯時保留原始結果，不讓整幀變成 null", () => {
  const { cv } = retryCv([THREE_CORNERS, BOARD_MARKERS]);
  cv.bilateralFilter = () => {
    throw new Error("prefilter failed");
  };
  const vision = createVision(cv, refs);
  const markers = vision.detect({ rows: 10, cols: 10 });
  expect(markers?.map((marker) => marker.id)).toEqual(THREE_CORNERS.map((marker) => marker.id));
});

test("完全沒有標記時不重試（相機沒對到棋盤不付前處理成本）", () => {
  const { cv, calls } = retryCv([[]]);
  const vision = createVision(cv, refs);
  const markers = vision.detect({ rows: 10, cols: 10 });
  expect(markers).toBeNull();
  expect(calls.bilateral).toEqual([]);
  expect(calls.resize).toEqual([]);
});

test("只有代表物、角標全漏時仍重試並補回四角", () => {
  const upscaled = BOARD_MARKERS.map((marker) => ({
    ...marker,
    center: [marker.center[0] * 1.3, marker.center[1] * 1.3] as [number, number],
  }));
  const { cv, calls } = retryCv([ONLY_PLAYERS, upscaled]);
  const vision = createVision(cv, refs);
  const markers = vision.detect({ rows: 10, cols: 10 });
  expect(markers?.map((marker) => marker.id)).toEqual([0, 1, 2, 3, 10, 11, 12]);
  expect(markers?.filter((marker) => marker.id < 10)).toHaveLength(4);
  expect(calls.bilateral).toEqual([8]);
});

test("重試只找到角標時，原始代表物依 ID 合併保留", () => {
  const retriedCorners = BOARD_MARKERS.filter((marker) => marker.id < 10).map((marker) => ({
    ...marker,
    center: [marker.center[0] * 1.3, marker.center[1] * 1.3] as [number, number],
  }));
  const { cv } = retryCv([THREE_CORNERS, retriedCorners]);
  const vision = createVision(cv, refs);
  const markers = vision.detect({ rows: 10, cols: 10 });
  expect(markers?.map((marker) => marker.id)).toEqual([0, 1, 2, 3, 10, 11, 12]);
  // 原始影格已抓到的角標沿用未濾波座標。
  expect(markers?.find((marker) => marker.id === 1)?.center).toEqual(
    THREE_CORNERS.find((marker) => marker.id === 1)?.center
  );
});

test("重試失敗後冷卻數幀，不讓每幀都付前處理成本", () => {
  const { cv, calls } = retryCv([THREE_CORNERS, THREE_CORNERS, THREE_CORNERS, THREE_CORNERS]);
  const vision = createVision(cv, refs);
  for (let frame = 0; frame < 3; frame++) {
    const markers = vision.detect({ rows: 10, cols: 10 });
    expect(markers).toHaveLength(THREE_CORNERS.length);
  }
  expect(calls.bilateral).toHaveLength(1);
});

test("重試只補到部分角標時也要冷卻，不能每幀重試", () => {
  const twoCorners = BOARD_MARKERS.filter((marker) => marker.id === 0 || marker.id === 1);
  const threeCorners = BOARD_MARKERS.filter((marker) => marker.id <= 2);
  const { cv, calls } = retryCv([twoCorners, threeCorners]);
  const vision = createVision(cv, refs);
  for (let frame = 0; frame < 3; frame++) {
    vision.detect({ rows: 10, cols: 10 });
  }
  expect(calls.bilateral).toHaveLength(1);
});

test("refine 參數由 vision.json 提供，主要與重試偵測器共用同一組", () => {
  const { cv, refineArgs } = retryCv([BOARD_MARKERS]);
  const vision = createVision(cv, refs);
  vision.detect({ rows: 10, cols: 10 });
  const expected = [
    refs.refine.minRepDistance,
    refs.refine.errorCorrectionRate,
    Number(refs.refine.checkAllOrders),
  ];
  expect(refineArgs).toEqual([expected, expected]);
});

test("dispose 釋放主要與重試路徑的 OpenCV 物件", () => {
  const { cv, deletes } = retryCv([BOARD_MARKERS]);
  const vision = createVision(cv, refs);
  vision.dispose();
  expect(deletes).toEqual({ detector: 2, params: 2, refine: 2, dict: 1 });
});
