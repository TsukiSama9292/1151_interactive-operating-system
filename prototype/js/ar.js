// WebCam 攝影機管理 — 權限只在使用者主動點擊後索取。
// 辨識管線（OpenCV.js 角點偵測）為 M2 實作；此模組先負責生命週期與降級。
// 攝影機畫面只留在瀏覽器記憶體：不截圖、不上傳、不寫 localStorage。

let stream = null;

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

// M2：把畫面幀交給 OpenCV.js 求棋盤四角點與格位座標。
// 回傳 null 表示本幀辨識失敗（UI 應保持手動選格可用）。
export async function detectBoard(_videoEl) {
  return null;
}
