// AR 對位與 3D 標記規格 — 純計算，不碰 WebGL／DOM／遊戲狀態。
// Three.js 場景在 ar-scene.js；本模組只回答「3D 物件要放在影像的哪裡」。

import { homography } from "./vision.js";

const ringCell = (i: any) =>
  i <= 6 ? { row: 6, col: i } : i <= 12 ? { row: 6 - (i - 6), col: 6 }
  : i <= 18 ? { row: 0, col: 6 - (i - 12) } : { row: i - 18, col: 0 };

// 由「棋盤座標 → 影像座標」建立投影器；角標不足回 null。
export function createProjector(cornerCenters: any, refs: any) {
  if (!cornerCenters || cornerCenters.length < 4) return null;
  const H = homography(refs.cornerReference, cornerCenters);
  if (!H) return null;
  return (bx: any, by: any) => {
    const w = H[6] * bx + H[7] * by + 1;
    if (Math.abs(w) < 1e-9) return null;
    return [(H[0] * bx + H[1] * by + H[2]) / w, (H[3] * bx + H[4] * by + H[5]) / w];
  };
}

// 格位中心在棋盤座標 → 影像座標。
export function tileScreenCenter(tileIndex: any, project: any, refs: any) {
  const { row, col } = ringCell(tileIndex);
  const bx = refs.boardOrigin[0] + (col + 0.5) * refs.cell;
  const by = refs.boardOrigin[1] + (row + 0.5) * refs.cell;
  return project(bx, by);
}

// 影像像素 → canvas 顯示盒（object-fit: contain 的 letterbox 轉換）。
export function mapImageToDisplay(point: any, viewport: any) {
  if (!point || !viewport?.srcWidth || !viewport?.srcHeight || !viewport?.width || !viewport?.height) return point;
  const scale = Math.min(viewport.width / viewport.srcWidth, viewport.height / viewport.srcHeight);
  return [
    (viewport.width - viewport.srcWidth * scale) / 2 + point[0] * scale,
    (viewport.height - viewport.srcHeight * scale) / 2 + point[1] * scale,
  ];
}

// 玩家的 3D 標記規格；只回資料，讓渲染層決定如何畫。
export function createMarkerSpecs(tiles: any, project: any, refs: any, { reducedMotion = false, viewport = null }: any = {}) {
  if (!project) return [];
  return tiles.map((t: any) => {
    const position = mapImageToDisplay(tileScreenCenter(t.tile, project, refs), viewport);
    const index = refs.playerIds.indexOf(t.id);
    return {
      id: t.id,
      tile: t.tile,
      position,
      playerIndex: index,
      size: refs.cell * 0.55 * (viewport ? Math.min(viewport.width / (viewport.srcWidth || 1), viewport.height / (viewport.srcHeight || 1)) : 1),
      animated: !reducedMotion,
    };
  });
}
