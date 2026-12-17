// @vitest-environment jsdom
// Vitest：攝影機生命週期（工單 04）— 只在使用者點擊後索取權限，關閉時釋放 track
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  detectBoard, frameToGray, isRunning, listVideoDevices, onTrackEnded,
  selectedCameraDevice, start, stop, switchCamera,
} from "../lib/camera";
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

test("列舉 videoinput：只回相機、無標籤時序號命名；不支援時回空陣列", async () => {
  vi.stubGlobal("navigator", {
    mediaDevices: {
      getUserMedia: vi.fn(),
      enumerateDevices: vi.fn().mockResolvedValue([
        { deviceId: "a", kind: "videoinput", label: "USB 相機" },
        { deviceId: "b", kind: "audioinput", label: "麥克風" },
        { deviceId: "c", kind: "videoinput", label: "" },
      ]),
    },
  });
  await expect(listVideoDevices()).resolves.toEqual([
    { deviceId: "a", label: "USB 相機" },
    { deviceId: "c", label: "相機 2" },
  ]);

  vi.stubGlobal("navigator", { mediaDevices: {} });
  await expect(listVideoDevices()).resolves.toEqual([]);
});

test("ideal 約束失敗退回最低可用約束；切換裝置先停舊 track 且只記在記憶體", async () => {
  const track1 = { stop: vi.fn() };
  const stream1 = { getTracks: () => [track1] };
  const track2 = { stop: vi.fn() };
  const stream2 = { getTracks: () => [track2] };
  const getUserMedia = vi.fn()
    .mockRejectedValueOnce(new Error("OverconstrainedError"))
    .mockResolvedValueOnce(stream1)
    .mockResolvedValueOnce(stream2);
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia, enumerateDevices: vi.fn().mockResolvedValue([]) } });
  const video = document.createElement("video");

  await expect(start(video)).resolves.toBe(stream1);
  expect(getUserMedia).toHaveBeenCalledTimes(2);
  expect(getUserMedia.mock.calls[1][0]).toEqual({ video: true });

  await switchCamera(video, "cam2");
  expect(track1.stop).toHaveBeenCalledTimes(1);
  expect(selectedCameraDevice()).toBe("cam2");
  expect(localStorage.length).toBe(0);
  stop(video);
});

test("track ended 通知訂閱者（相機被拔掉）；stop 後不再通知", async () => {
  const listeners: Record<string, () => void> = {};
  const track = {
    stop: vi.fn(),
    addEventListener: (name: string, cb: () => void) => { listeners[name] = cb; },
  };
  const stream = { getTracks: () => [track] };
  const stream2 = { getTracks: () => [{ stop: vi.fn() }] };
  vi.stubGlobal("navigator", {
    mediaDevices: { getUserMedia: vi.fn().mockResolvedValueOnce(stream).mockResolvedValueOnce(stream2) },
  });
  const onEnded = vi.fn();
  onTrackEnded(onEnded);
  const video = document.createElement("video");
  await start(video);
  listeners.ended?.();
  expect(onEnded).toHaveBeenCalledTimes(1);
  expect(isRunning()).toBe(false);
  // 中斷後重新開啟應取得新 stream，不是死串流。
  await expect(start(video)).resolves.toBe(stream2);
  stop(video);
  listeners.ended?.();
  expect(onEnded).toHaveBeenCalledTimes(1);
  onTrackEnded(null);
});

test("無影片尺寸或無影格時降級回 null，不拋未處理例外", () => {
  const fakeCv = { Mat: class {}, imread: vi.fn(), cvtColor: vi.fn(), COLOR_RGBA2GRAY: 6 };
  const video = document.createElement("video");
  expect(frameToGray(fakeCv, video)).toBeNull();
  expect(detectBoard(video, fakeCv, vision)).toBeNull();
});
