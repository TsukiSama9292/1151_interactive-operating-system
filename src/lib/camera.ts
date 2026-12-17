// 攝影機生命週期與影格擷取 — client only，不碰遊戲狀態。
// 權限只在使用者點擊「開啟相機」後索取；關閉或離開頁面釋放所有 track。
// 畫面只留在瀏覽器記憶體：不截圖、不上傳、不寫 localStorage。

import { createPipeline } from "./vision";
import {
  fallbackVideoConstraints, frameLuminanceStats, idealVideoConstraints, videoDeviceLabel,
  type LuminanceStats,
} from "./camera-diagnostics";

let stream: MediaStream | null = null;
let startPromise: Promise<MediaStream> | null = null;
let startGeneration = 0;
let cvPromise: Promise<any> | null = null;
let pipeline: ReturnType<typeof createPipeline> | null = null;
// 選定裝置只記在本次工作階段記憶體（工單 16）：不寫 localStorage。
let rememberedDeviceId: string | null = null;
let trackEndedCallback: (() => void) | null = null;
let endedSuppressed = false;

export function isRunning() {
  return stream !== null;
}

export function selectedCameraDevice(): string | null {
  return rememberedDeviceId;
}

/** 訂閱 track ended（相機被拔掉／串流中斷）；傳 null 取消訂閱。 */
export function onTrackEnded(callback: (() => void) | null) {
  trackEndedCallback = callback;
}

export interface VideoDeviceInfo {
  deviceId: string;
  label: string;
}

/** 列舉 videoinput；不支援或失敗回空陣列（UI 據此不顯示選擇器）。 */
export async function listVideoDevices(): Promise<VideoDeviceInfo[]> {
  const devices = navigator.mediaDevices?.enumerateDevices;
  if (typeof devices !== "function") return [];
  try {
    const all = await devices.call(navigator.mediaDevices);
    return all
      .filter((d) => d.kind === "videoinput")
      .map((d, index) => ({ deviceId: d.deviceId, label: videoDeviceLabel(d.label, index) }));
  } catch {
    return [];
  }
}

export function start(
  video: HTMLVideoElement,
  { width = 1280, height = 720, deviceId }: { width?: number; height?: number; deviceId?: string } = {}
) {
  if (stream) return Promise.resolve(stream);
  // 授權對話框還開著時重複點擊不能建立第二條 stream（第一條會泄漏）。
  if (startPromise) return startPromise;
  if (!navigator.mediaDevices?.getUserMedia) {
    const error: any = new Error("UNSUPPORTED");
    error.code = "UNSUPPORTED";
    return Promise.reject(error);
  }
  const generation = ++startGeneration;
  const targetDevice = deviceId ?? rememberedDeviceId ?? undefined;
  if (targetDevice) rememberedDeviceId = targetDevice;
  endedSuppressed = false;
  const mediaDevices = navigator.mediaDevices;
  const tryStart = async (): Promise<MediaStream> => {
    try {
      return await mediaDevices.getUserMedia(
        width === 1280 && height === 720
          ? (idealVideoConstraints(targetDevice) as MediaStreamConstraints)
          : { video: { width, height, ...(targetDevice ? { deviceId: { exact: targetDevice } } : {}) } }
      );
    } catch (error) {
      // 只有解析度／裝置不可用才退回最低可用約束；權限被拒不要重複彈窗（工單 16）。
      const name = (error as { name?: string })?.name ?? "";
      const message = (error as { message?: string })?.message ?? "";
      const retryable = /Overconstrained|NotFound/.test(name) || /Overconstrained|NotFound/.test(message);
      if (!retryable) throw error;
      // 已失敗的指定裝置不再記住，避免拔除的 USB 相機被永遠重試。
      rememberedDeviceId = null;
      return mediaDevices.getUserMedia(fallbackVideoConstraints() as MediaStreamConstraints);
    }
  };
  startPromise = tryStart()
    .then((next) => {
      // 若期間已關閉辨識，立刻釋放遲到的 stream，不留未熄燈的 track。
      if (generation !== startGeneration) {
        next.getTracks().forEach((track) => track.stop());
        throw new Error("START_CANCELLED");
      }
      stream = next;
      video.srcObject = next;
      for (const track of next.getTracks()) {
        track.addEventListener?.("ended", () => {
          // 串流已死就清除引用：下次 start 不會拿到死 stream（工單 16）。
          if (stream === next) stream = null;
          if (!endedSuppressed) trackEndedCallback?.();
        });
      }
      // 只設定 srcObject 不會自動播放；停在第一幀會讓辨識永遠拿到空白畫面。
      try {
        const played = video.play();
        if (played && typeof played.catch === "function") played.catch(() => {});
      } catch {
        // jsdom 或不允許自動播放的瀏覽器：偵測迴圈仍會持續嘗試。
      }
      return next;
    })
    .finally(() => {
      startPromise = null;
    });
  return startPromise;
}

/** 切換相機：記住選擇（僅記憶體）、立即停止舊 track，再以新裝置啟動。 */
export async function switchCamera(video: HTMLVideoElement, deviceId: string) {
  rememberedDeviceId = deviceId;
  stop(video);
  return start(video, { deviceId });
}

export function stop(video?: HTMLVideoElement | null) {
  startGeneration += 1;
  endedSuppressed = true;
  stream?.getTracks().forEach((track) => track.stop()); // 錄影指示燈必須熄滅
  stream = null;
  startPromise = null;
  if (video) video.srcObject = null;
}

// OpenCV.js 由 pnpm 套件提供，離線可執行；並行呼叫共用同一個 promise。
export function loadOpenCV(): Promise<any> {
  if (cvPromise) return cvPromise;
  cvPromise = (async () => {
    // 透過 wrapper 取得 CJS 的 module.exports；直接 await 套件 namespace 會被
    // Next/Turbopack 的 then 轉接層弄壞（Promise.prototype.then receiver 錯誤）。
    const mod: any = await import("./opencv-loader");
    let cv: any = mod.default ?? mod;
    // Emscripten 的 thenable Module 不是 Promise 實例，但 await 會正確呼叫它自己的 then。
    if (cv?.then && !cv.Mat) cv = await cv;
    if (!cv?.Mat) {
      await new Promise<void>((resolve, reject) => {
        const deadline = Date.now() + 15000;
        const timer = setInterval(() => {
          if (cv?.Mat) {
            clearInterval(timer);
            resolve();
          } else if (Date.now() > deadline) {
            clearInterval(timer);
            reject(new Error("OpenCV.js 初始化逾時"));
          }
        }, 20);
      });
    }
    if (typeof cv.aruco_ArucoDetector !== "function" || typeof cv.getPredefinedDictionary !== "function") {
      throw new Error("OpenCV.js 缺少 ArUco API");
    }
    return cv;
  })().catch((error) => {
    cvPromise = null; // 失敗後允許重試，不永久快取 reject。
    throw error;
  });
  return cvPromise;
}

// 從攝影機畫面取一幀轉灰階 cv.Mat；用完必須 delete()。
export function frameToGray(cv: any, video: HTMLVideoElement | null) {
  if (!video?.videoWidth || !video.videoHeight) return null;
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  let rgba: any = null;
  try {
    canvas.getContext("2d")?.drawImage(video, 0, 0);
    rgba = cv.imread(canvas);
    const gray = new cv.Mat();
    cv.cvtColor(rgba, gray, cv.COLOR_RGBA2GRAY);
    return gray;
  } catch {
    return null;
  } finally {
    rgba?.delete();
  }
}

// 單幀交給 vision 管線；回傳 null 表示失敗（UI 保持手動選格可用）。
export function detectBoard(video: HTMLVideoElement | null, cv: any, refs: any) {
  const gray = frameToGray(cv, video);
  if (!gray) return null;
  try {
    if (!pipeline) pipeline = createPipeline(cv, refs);
    return pipeline.analyze(gray);
  } catch {
    return null;
  } finally {
    gray.delete();
  }
}

/** 取樣目前影格亮度（32×18 灰階）：供全黑診斷；無尺寸或 canvas 不可用回 null。只留在記憶體。 */
export function sampleFrameLuminance(video: HTMLVideoElement | null): LuminanceStats | null {
  if (!video?.videoWidth || !video.videoHeight) return null;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 32;
    canvas.height = 18;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, 32, 18);
    const data = ctx.getImageData(0, 0, 32, 18).data;
    const gray = new Uint8Array(32 * 18);
    for (let i = 0; i < gray.length; i++) {
      gray[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
    }
    return frameLuminanceStats(gray);
  } catch {
    return null;
  }
}

export function resetDetection() {
  pipeline?.reset();
}

export function releaseDetection() {
  pipeline?.dispose();
  pipeline = null;
}
