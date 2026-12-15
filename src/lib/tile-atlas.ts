// 格位標籤 atlas 的純版面計算：20 格共用一張 canvas 貼圖，減少材質與 draw call。
// 這個模組不碰 DOM／Three.js，canvas 繪製與幾何組裝留在 board-scene。

export const TILE_ATLAS = Object.freeze({
  /** 每列最多幾格；20 格剛好 4×5。 */
  columns: 4,
  cellWidth: 256,
  cellHeight: 128,
});

export interface AtlasLayout {
  columns: number;
  rows: number;
  width: number;
  height: number;
  cellWidth: number;
  cellHeight: number;
}

export interface AtlasCell {
  /** canvas 像素左上角。 */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Three.js UV：u0／v0 是 cell 左下角，u1／v1 是右上角。 */
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}

export function atlasLayout(count: number): AtlasLayout {
  if (!Number.isInteger(count) || count <= 0) {
    throw new Error(`atlas count must be a positive integer, got ${count}`);
  }
  const columns = Math.min(TILE_ATLAS.columns, count);
  const rows = Math.ceil(count / columns);
  return {
    columns,
    rows,
    width: columns * TILE_ATLAS.cellWidth,
    height: rows * TILE_ATLAS.cellHeight,
    cellWidth: TILE_ATLAS.cellWidth,
    cellHeight: TILE_ATLAS.cellHeight,
  };
}

export function atlasCell(index: number, layout: AtlasLayout): AtlasCell {
  const capacity = layout.columns * layout.rows;
  if (!Number.isInteger(index) || index < 0 || index >= capacity) {
    throw new Error(`atlas cell ${index} is outside 0..${capacity - 1}`);
  }
  const column = index % layout.columns;
  const row = Math.floor(index / layout.columns);
  const x = column * layout.cellWidth;
  const y = row * layout.cellHeight;
  return {
    x,
    y,
    width: layout.cellWidth,
    height: layout.cellHeight,
    u0: x / layout.width,
    u1: (x + layout.cellWidth) / layout.width,
    // canvas 的 y 向下、UV 的 v 向上；CanvasTexture 預設 flipY，這裡先換算成 v。
    v0: 1 - (y + layout.cellHeight) / layout.height,
    v1: 1 - y / layout.height,
  };
}
