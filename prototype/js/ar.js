// WebCam 攝影機管理與影格擷取 — 權限只在使用者主動點擊後索取。
// 辨識演算法在 vision.js；本模組不碰遊戲狀態，只回傳事件資料。
// 攝影機畫面只留在瀏覽器記憶體：不截圖、不上傳、不寫 localStorage。

import { createPipeline } from "./vision.js";

let stream = null;
let cvPromise = null;
let pipeline = null;

export function isRunning() {
  return stream !== null;
}

export async function start(videoEl, { width = 1280, height = 720 } = {}) {
  if (stream) return stream;
  if (!navigator.mediaDevices?.getUserMedia) {
    const err = new Error("UNSUPPORTED");
    err.code = "UNSUPPORTED";
    throw err;
  }
  stream = await navigator.mediaDevices.getUserMedia({ video: { width, height } });
  videoEl.srcObject = stream;
  return stream;
}

export function stop(videoEl) {
  if (!stream) return;
  stream.getTracks().forEach((t) => t.stop()); // 瀏覽器錄製指示燈必須熄滅
  stream = null;
  if (videoEl) videoEl.srcObject = null;
}

// 本機載入 OpenCV.js（無 build、無 CDN）；並行呼叫共用同一個 promise。
export function loadOpenCV() {
  if (cvPromise) return cvPromise;
  const ready = () =>
    window.cv?.Mat && typeof window.cv.aruco_ArucoDetector === "function"
      ? window.cv
      : null;
  if (ready()) {
    cvPromise = Promise.resolve(window.cv);
    return cvPromise;
  }
  cvPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const deadline = Date.now() + 15000;
    const timer = setInterval(() => {
      const cv = ready();
      if (cv) {
        clearInterval(timer);
        resolve(cv);
      } else if (Date.now() > deadline) {
        clearInterval(timer);
        script.remove();
        cvPromise = null;
        reject(new Error("OpenCV.js 初始化逾時"));
      }
    }, 20);
    script.src = "vendor/opencv.js";
    script.onload = () => {
      // WASM 初始化非同步；等 aruco API 完整出現再 resolve。
    };
    script.onerror = () => {
      clearInterval(timer);
      script.remove();
      cvPromise = null;
      reject(new Error("OpenCV.js 載入失敗"));
    };
    document.head.appendChild(script);
  });
  return cvPromise;
}

// 從攝影機畫面取一幀轉灰階 cv.Mat；用完必須 delete()。
export function frameToGray(cv, videoEl) {
  if (!videoEl?.videoWidth || !videoEl.videoHeight) return null;
  const canvas = document.createElement("canvas");
  canvas.width = videoEl.videoWidth;
  canvas.height = videoEl.videoHeight;
  let rgba = null;
  try {
    canvas.getContext("2d").drawImage(videoEl, 0, 0);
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

// 把單幀交給 vision.js 管線；回傳 null 表示失敗（UI 應保持手動選格可用）。
export function detectBoard(videoEl, cv, refs) {
  if (!pipeline) pipeline = createPipeline(cv, refs);
  const gray = frameToGray(cv, videoEl);
  if (!gray) return null;
  try {
    return pipeline.analyze(gray);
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
