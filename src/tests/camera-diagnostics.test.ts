import { expect, test } from "vitest";
import {
  createBlackFrameDetector, fallbackVideoConstraints, frameLuminanceStats,
  idealVideoConstraints, isNearBlackFrame, videoDeviceLabel,
} from "../lib/camera-diagnostics";

test("亮度統計：全黑影格 mean≈0、variance≈0；亮暗混合 variance 大", () => {
  const black = frameLuminanceStats(new Uint8Array(100).fill(0));
  expect(black.mean).toBe(0);
  expect(black.variance).toBe(0);
  expect(isNearBlackFrame(black)).toBe(true);

  const mixed = frameLuminanceStats(new Uint8Array([0, 255, 0, 255]));
  expect(mixed.mean).toBeCloseTo(127.5, 5);
  expect(mixed.variance).toBeGreaterThan(1000);
  expect(isNearBlackFrame(mixed)).toBe(false);

  const dim = frameLuminanceStats(new Uint8Array(50).fill(6));
  expect(isNearBlackFrame(dim)).toBe(true);
  expect(frameLuminanceStats(new Uint8Array(0))).toEqual({ mean: 0, variance: 0 });
});

test("全黑持續約 2–3 秒才判定 black；中途亮起即重置", () => {
  const detector = createBlackFrameDetector();
  const black = { mean: 2, variance: 1 };
  const bright = { mean: 120, variance: 400 };
  expect(detector.sample(0, black)).toBe("ok");
  expect(detector.sample(1000, black)).toBe("ok");
  expect(detector.sample(2499, black)).toBe("ok");
  expect(detector.sample(2500, black)).toBe("black");
  // 亮起後重置：下一次黑幀重新計時。
  expect(detector.sample(2600, bright)).toBe("ok");
  expect(detector.sample(2700, black)).toBe("ok");
  // 非黑但偏暗（mean 高於門檻）不判定。
  expect(detector.sample(10000, { mean: 40, variance: 2 })).toBe("ok");
});

test("串流約束：先 ideal 1280×720，失敗退回最低可用；裝置指定用 exact", () => {
  expect(idealVideoConstraints()).toEqual({ video: { width: { ideal: 1280 }, height: { ideal: 720 } } });
  expect(idealVideoConstraints("cam1")).toEqual({
    video: { deviceId: { exact: "cam1" }, width: { ideal: 1280 }, height: { ideal: 720 } },
  });
  expect(fallbackVideoConstraints()).toEqual({ video: true });
});

test("裝置名稱：無標籤（未授權）時以序號命名，不回空字串", () => {
  expect(videoDeviceLabel("USB Camera", 0)).toBe("USB Camera");
  expect(videoDeviceLabel("", 1)).toBe("相機 2");
  expect(videoDeviceLabel(undefined, 2)).toBe("相機 3");
});
