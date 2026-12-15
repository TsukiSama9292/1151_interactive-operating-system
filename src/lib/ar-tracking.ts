// 相機定位狀態 — 純計算，不碰 DOM／攝影機／遊戲狀態。
// 「約 1 秒」的遺失門檻只在這裡定義，UI 與偵測迴圈共用。

export const TRACKING_LOST_MS = 1000;

// 隔離 performance.now 的呼叫點：元件層只呼叫這個函式，維持 render 純度檢查。
export function nowMs() {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

// lastSeenAt 為最後一次穩定辨識的時間戳（performance.now 或 Date.now 皆可，
// 只要呼叫端使用同一個時鐘）。從未看見（<= 0）視為遺失。
export function trackingLost(now: number, lastSeenAt: number, threshold = TRACKING_LOST_MS) {
  if (!Number.isFinite(now) || !Number.isFinite(lastSeenAt) || lastSeenAt <= 0) return true;
  return now - lastSeenAt > threshold;
}
