// @vitest-environment jsdom
// Vitest：攝影機生命週期（工單 04）— 只在使用者點擊後索取權限，關閉時釋放 track
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { detectBoard, frameToGray, isRunning, start, stop } from "../lib/camera";
import { vision } from "../lib/data";

beforeEach(() => {
  stop();
  // jsdom 沒有實作 play()；預設給一個 resolved promise，避免測試輸出噪音。
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
});
afterEach(() => {
  stop();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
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

test("start 會啟動影片播放，避免停在第一幀", async () => {
  const stream = { getTracks: () => [{ stop: vi.fn() }] };
  const getUserMedia = vi.fn().mockResolvedValue(stream);
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
  const video = document.createElement("video");
  const play = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(video, "play", { value: play });

  await start(video);
  expect(play).toHaveBeenCalledTimes(1);

  stop(video);
});

test("play() 被拒絕時 start 仍成功，不留未處理的 rejection", async () => {
  const stream = { getTracks: () => [{ stop: vi.fn() }] };
  const getUserMedia = vi.fn().mockResolvedValue(stream);
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
  const video = document.createElement("video");
  const play = vi.fn().mockRejectedValue(new Error("NotAllowedError"));
  Object.defineProperty(video, "play", { value: play });

  const unhandled = vi.fn();
  process.on("unhandledRejection", unhandled);
  try {
    await expect(start(video)).resolves.toBe(stream);
    expect(play).toHaveBeenCalledTimes(1);
    // 讓被吞掉的 rejection 有機會浮到 unhandledRejection；有處理就不會呼叫監聽器。
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(unhandled).not.toHaveBeenCalled();
  } finally {
    process.off("unhandledRejection", unhandled);
    stop(video);
  }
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
