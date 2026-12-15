// Vitest：相機面板的辨識摘要文字（純函式，不碰 DOM）。
import { expect, test } from "vitest";
import { formatDetectionSummary } from "../lib/ui";

test("沒有結果或 0 個標記時顯示尚未看到棋盤", () => {
  expect(formatDetectionSummary(null)).toBe("尚未看到棋盤");
  expect(formatDetectionSummary({ markers: 0, corners: 0, cornerTotal: 4, players: 0 })).toBe(
    "尚未看到棋盤"
  );
});

test("7 個標記、4 個角標、3 個代表物", () => {
  expect(formatDetectionSummary({ markers: 7, corners: 4, cornerTotal: 4, players: 3 })).toBe(
    "棋盤四角 4/4 · 代表物 3"
  );
});

test("角標總數不是硬編的 4", () => {
  expect(formatDetectionSummary({ markers: 5, corners: 2, cornerTotal: 6, players: 1 })).toBe(
    "棋盤四角 2/6 · 代表物 1"
  );
});
