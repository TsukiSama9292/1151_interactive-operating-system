// 相機影格診斷與串流約束 — 純計算，不碰 DOM／權限／遊戲狀態（工單 16）。
// 時間由呼叫端注入；亮度取樣與 getUserMedia 生命週期由 camera.ts 與 Game 迴圈負責。

export interface LuminanceStats {
  mean: number;
  variance: number;
}

/** 灰階像素陣列的亮度統計（每元素一像素）；空陣列回全零。 */
export function frameLuminanceStats(gray: Uint8Array | Uint8ClampedArray): LuminanceStats {
  if (gray.length === 0) return { mean: 0, variance: 0 };
  let sum = 0;
  for (const v of gray) sum += v;
  const mean = sum / gray.length;
  let sq = 0;
  for (const v of gray) sq += (v - mean) * (v - mean);
  return { mean, variance: sq / gray.length };
}

/** 接近全黑：均值與變異都低（蓋住鏡頭／斷線的黑幀）。 */
export function isNearBlackFrame(stats: LuminanceStats): boolean {
  return stats.mean <= 10 && stats.variance <= 25;
}

export type BlackFrameState = "ok" | "black";

export interface BlackFrameDetector {
  sample(nowMs: number, stats: LuminanceStats): BlackFrameState;
  reset(): void;
}

/**
 * 全黑持續偵測：黑幀連續達 sustainMs（預設 2.5 秒）才判 black；
 * 任一非黑幀重置計時。時間由外部注入，方便測試與迴圈共用。
 */
export function createBlackFrameDetector({ sustainMs = 2500 }: { sustainMs?: number } = {}): BlackFrameDetector {
  let since: number | null = null;
  return {
    sample(nowMs, stats) {
      if (!isNearBlackFrame(stats)) {
        since = null;
        return "ok";
      }
      since ??= nowMs;
      return nowMs - since >= sustainMs ? "black" : "ok";
    },
    reset() {
      since = null;
    },
  };
}

/** 第一次嘗試：ideal 1280×720（加上指定裝置時 exact 鎖定）。 */
export function idealVideoConstraints(deviceId?: string) {
  return {
    video: {
      ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
      width: { ideal: 1280 },
      height: { ideal: 720 },
    },
  };
}

/** 退回方案：最低可用約束（工單 16 要求 `{ video: true }`，不鎖已失敗的裝置）。 */
export function fallbackVideoConstraints() {
  return { video: true as const };
}

/** 裝置顯示名稱：授權前 label 為空字串時以序號命名（FaceTime 相機等）。 */
export function videoDeviceLabel(label: string | undefined, index: number): string {
  return label && label.trim().length > 0 ? label : `相機 ${index + 1}`;
}
