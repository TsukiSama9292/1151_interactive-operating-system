// Vitest：相機定位遺失門檻（工單 08）。
import { expect, test } from "vitest";
import { TRACKING_LOST_MS, trackingLost } from "../lib/ar-tracking";

test("約 1 秒內仍視為定位中，超過門檻才顯示等待", () => {
  expect(TRACKING_LOST_MS).toBe(1000);
  expect(trackingLost(1000, 1000)).toBe(false);
  expect(trackingLost(1999, 1000)).toBe(false);
  expect(trackingLost(2000, 1000)).toBe(false);
  expect(trackingLost(2001, 1000)).toBe(true);
  expect(trackingLost(2001, 1000, 500)).toBe(true);
  expect(trackingLost(1200, 1000, 500)).toBe(false);
});

test("從未看見定位時視為遺失；不合法時間不拋例外", () => {
  expect(trackingLost(5000, 0)).toBe(true);
  expect(trackingLost(5000, -1)).toBe(true);
  expect(trackingLost(Number.NaN, 1000)).toBe(true);
  expect(trackingLost(5000, Number.NaN)).toBe(true);
});
