// @vitest-environment jsdom
// Vitest：攝影機生命週期（工單 04）— 只在使用者點擊後索取權限，關閉時釋放 track
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { detectBoard, frameToGray, isRunning, start, stop } from "../lib/camera";
import { vision } from "../lib/data";

beforeEach(() => stop());
afterEach(() => {
  stop();
  vi.unstubAllGlobals();
});

test("未呼叫 start 不索取權限；start 後掛起 stream，stop 釋放 track", async () => {
  const track = { stop: vi.fn() };
  const stream = { getTracks: () => [track] };
  const getUserMedia = vi.fn().mockResolvedValue(stream);
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
  const video = document.createElement("video");

  expect(getUserMedia).not.toHaveBeenCalled();
  expect(isRunning()).toBe(false);

  await start(video);
  expect(getUserMedia).toHaveBeenCalledTimes(1);
  expect(video.srcObject).toBe(stream);
  expect(isRunning()).toBe(true);

  stop(video);
  expect(track.stop).toHaveBeenCalledTimes(1);
  expect(video.srcObject).toBeNull();
  expect(isRunning()).toBe(false);
});

test("授權對話框還開著時重複點擊不建立第二條 stream", async () => {
  let resolveFirst: (value: unknown) => void = () => {};
  const getUserMedia = vi.fn().mockImplementation(
    () => new Promise((resolve) => { resolveFirst = resolve; })
  );
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
  const video = document.createElement("video");

  const first = start(video);
  const second = start(video);
  expect(getUserMedia).toHaveBeenCalledTimes(1);

  const stream = { getTracks: () => [{ stop: vi.fn() }] };
  resolveFirst(stream);
  await Promise.all([first, second]);
  expect(video.srcObject).toBe(stream);
});

test("瀏覽器不支援攝影機時回 UNSUPPORTED，不中斷遊戲", async () => {
  vi.stubGlobal("navigator", {});
  await expect(start(document.createElement("video"))).rejects.toMatchObject({ code: "UNSUPPORTED" });
});

test("無影片尺寸或無影格時降級回 null，不拋未處理例外", () => {
  const fakeCv = { Mat: class {}, imread: vi.fn(), cvtColor: vi.fn(), COLOR_RGBA2GRAY: 6 };
  const video = document.createElement("video");
  expect(frameToGray(fakeCv, video)).toBeNull();
  expect(detectBoard(video, fakeCv, vision)).toBeNull();
});
