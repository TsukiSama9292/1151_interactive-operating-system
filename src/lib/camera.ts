// 攝影機生命週期與影格擷取 — client only，不碰遊戲狀態。
// 權限只在使用者點擊「啟動辨識」後索取；關閉或離開頁面釋放所有 track。
// 畫面只留在瀏覽器記憶體：不截圖、不上傳、不寫 localStorage。

import { createPipeline } from "./vision";

let stream: MediaStream | null = null;
let startPromise: Promise<MediaStream> | null = null;
let startGeneration = 0;
let cvPromise: Promise<any> | null = null;
let pipeline: ReturnType<typeof createPipeline> | null = null;

export function isRunning() {
  return stream !== null;
}

export function start(video: HTMLVideoElement, { width = 1280, height = 720 } = {}) {
  if (stream) return Promise.resolve(stream);
  // 授權對話框還開著時重複點擊不能建立第二條 stream（第一條會泄漏）。
  if (startPromise) return startPromise;
  if (!navigator.mediaDevices?.getUserMedia) {
    const error: any = new Error("UNSUPPORTED");
    error.code = "UNSUPPORTED";
    return Promise.reject(error);
  }
  const generation = ++startGeneration;
  startPromise = navigator.mediaDevices
    .getUserMedia({ video: { width, height } })
    .then((next) => {
      // 若期間已關閉辨識，立刻釋放遲到的 stream，不留未熄燈的 track。
      if (generation !== startGeneration) {
        next.getTracks().forEach((track) => track.stop());
        throw new Error("START_CANCELLED");
      }
      stream = next;
      video.srcObject = next;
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

export function stop(video?: HTMLVideoElement | null) {
  startGeneration += 1;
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

export function resetDetection() {
  pipeline?.reset();
}

export function releaseDetection() {
  pipeline?.dispose();
  pipeline = null;
}
