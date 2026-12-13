// CV 定位管線 — 純模組，不碰 DOM／攝影機／遊戲狀態。
// OpenCV.js 由外部注入（瀏覽器用 window.cv，Node 測試用 require）。
// 所有棋盤／代表物辨識結果以事件資料回傳，上層再決定如何更新遊戲。

export function createVision(cv: any, refs: any) {
  const dict = cv.getPredefinedDictionary(cv[refs.dictionary]);
  const detector = new cv.aruco_ArucoDetector(
    dict,
    new cv.aruco_DetectorParameters(),
    new cv.aruco_RefineParameters(10, 3, true)
  );

  return {
    // 傳入灰階 cv.Mat，回傳標記陣列；無標記或辨識失敗回 null。
    detect(mat: any) {
      if (!mat || !mat.rows || !mat.cols) return null;
      const corners = new cv.MatVector();
      const ids = new cv.Mat();
      try {
        detector.detectMarkers(mat, corners, ids);
        // 5.0 build 回傳 1×N，4.x 回傳 N×1；total() 在兩種版面都是標記數。
        const count = ids.total();
        if (!count) return null;
        const markers = [];
        for (let i = 0; i < count; i++) {
          const markerMat = corners.get(i);
          const raw = markerMat.data;
          const pts = new Float32Array(raw.buffer, raw.byteOffset, 8);
          let x = 0, y = 0;
          for (let k = 0; k < 4; k++) {
            x += pts[k * 2];
            y += pts[k * 2 + 1];
          }
          markers.push({
            id: ids.rows === 1 ? ids.intAt(0, i) : ids.intAt(i, 0),
            center: [x / 4, y / 4],
          });
          markerMat.delete();
        }
        return markers;
      } catch {
        return null;
      } finally {
        corners.delete();
        ids.delete();
      }
    },
    dispose() {
      detector.delete();
      dict.delete();
    },
  };
}

// 依 ID 範圍把標記分成棋盤角標與玩家代表物；角標以 ID 排序對齊參考順序。
export function classifyMarkers(markers: any, refs: any) {
  const corners = new Set(refs.cornerIds);
  const players = new Set(refs.playerIds);
  return {
    corners: markers.filter((m: any) => corners.has(m.id)).sort((a: any, b: any) => a.id - b.id),
    players: markers.filter((m: any) => players.has(m.id)).sort((a: any, b: any) => a.id - b.id),
  };
}

// 4 組 (u,v)->(x,y) 求 3×3 單應矩陣，把影像座標映射到棋盤座標。
export function homography(src: any, dst: any) {
  const A = [];
  const b = [];
  for (let i = 0; i < 4; i++) {
    const [u, v] = src[i];
    const [x, y] = dst[i];
    A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]);
    b.push(x);
    A.push([0, 0, 0, u, v, 1, -u * y, -v * y]);
    b.push(y);
  }
  // 八元一次方程組：高斯消去（固定 8 未知數，無外部依賴）。
  for (let col = 0; col < 8; col++) {
    let pivot = col;
    for (let r = col + 1; r < 8; r++) {
      if (Math.abs(A[r][col]) > Math.abs(A[pivot][col])) pivot = r;
    }
    if (Math.abs(A[pivot][col]) < 1e-12) return null;
    [A[col], A[pivot]] = [A[pivot], A[col]];
    [b[col], b[pivot]] = [b[pivot], b[col]];
    const d = A[col][col];
    for (let c = col; c < 8; c++) A[col][c] /= d;
    b[col] /= d;
    for (let r = 0; r < 8; r++) {
      if (r === col) continue;
      const f = A[r][col];
      if (!f) continue;
      for (let c = col; c < 8; c++) A[r][c] -= f * A[col][c];
      b[r] -= f * b[col];
    }
  }
  return b;
}

function project(H: any, u: any, v: any) {
  const w = H[6] * u + H[7] * v + 1;
  if (Math.abs(w) < 1e-9) return null;
  return [(H[0] * u + H[1] * v + H[2]) / w, (H[3] * u + H[4] * v + H[5]) / w];
}

// 6x6 外圈 20 格的逆映射：座標 → 格位 index；內圈或非格位回 null。
// index 0 在右下，沿下邊往左 → 左邊往上 → 上邊往右 → 右邊往下（與 ui.ts ringCell 互逆）。
export function tileIndexFromCell(row: any, col: any, size = 6) {
  const s = size - 1;
  if (row === s && col >= 0 && col <= s) return s - col;
  if (col === 0 && row >= 0 && row < s) return s + (s - row);
  if (row === 0 && col >= 1 && col <= s) return s * 2 + col;
  if (col === s && row >= 1 && row < s) return s * 3 + row;
  return null;
}

// 把玩家標記中心映射到格位；角標不足或單應矩陣無解回 null。
export function mapToTiles(classified: any, refs: any) {
  if (!classified || classified.corners.length < 4) return null;
  const H = homography(
    classified.corners.map((m: any) => m.center),
    refs.cornerReference
  );
  if (!H) return null;
  const result = [];
  for (const player of classified.players) {
    const p = project(H, player.center[0], player.center[1]);
    if (!p) continue;
    const col = Math.floor((p[0] - refs.boardOrigin[0]) / refs.cell);
    const row = Math.floor((p[1] - refs.boardOrigin[1]) / refs.cell);
    const tile = tileIndexFromCell(row, col, refs.size ?? 6);
    if (tile !== null) result.push({ id: player.id, tile });
  }
  return result;
}

// 多幀一致性：連續 n 幀結果相同才輸出，避免抖動誤觸發。
export function createStabilizer(n = 3) {
  let history: any[] = [];
  return {
    push(result: any) {
      if (!result) {
        history = [];
        return null;
      }
      history.push(JSON.stringify(result));
      if (history.length > n) history.shift();
      if (history.length === n && history.every((x: any) => x === history[0])) return result;
      return null;
    },
    reset() {
      history = [];
    },
  };
}

// 把偵測、分類、映射、多幀穩定化組成一條可重複使用的管線。
// 只回傳資料，不改遊戲狀態；上層自行決定是否觸發事件。
export function createPipeline(cv: any, refs: any) {
  const vision = createVision(cv, refs);
  const stabilizer = createStabilizer(refs.minStableFrames);
  return {
    analyze(mat: any) {
      const markers = vision.detect(mat);
      if (!markers) {
        stabilizer.reset();
        return null;
      }
      const classified = classifyMarkers(markers, refs);
      const stats = {
        corners: classified.corners.map((m: any) => m.center),
        players: classified.players.length,
        markers: markers.length,
      };
      const tiles = mapToTiles(classified, refs);
      if (!tiles || tiles.length === 0) {
        // 有標記但角標不足或代表物映射不到格位：回傳統計讓 UI 能如實顯示，
        // 但不當成穩定的空事件。
        stabilizer.reset();
        return { ...stats, tiles: [], confidence: 0, stable: false };
      }
      // 只對整數格位做穩定化；markers 的像素座標每幀浮動，不能進歷史。
      const stable = stabilizer.push(tiles);
      return {
        ...stats,
        tiles: stable ?? [],
        confidence: stable ? 1 : 0,
        stable: !!stable,
      };
    },
    reset: () => stabilizer.reset(),
    dispose: () => vision.dispose(),
  };
}
