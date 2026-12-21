// 列印素材的實體尺寸（mm）— 依 50cm 棋盤與 A4 紙張定案。
// 元件、頁面與測試共用這一份，避免各自寫死數字或互相漂移。
import { vision } from "./data";

/** 棋盤大圖輸出邊長：50×50cm（見 docs/gameplay/rules.md）。 */
export const BOARD_PRINT_MM = 500;
/** src/assets/board-layout.svg 的 viewBox 邊長（990 單位＝500mm）。 */
export const BOARD_LAYOUT_UNITS = 990;
/** board-layout.svg 的格位磚面邊長（單位）。 */
export const BOARD_TILE_UNITS = 124;

function unitsToMm(units: number): number {
  return Math.round((BOARD_PRINT_MM / BOARD_LAYOUT_UNITS) * units * 10) / 10;
}

/** 相鄰格位中心距（vision.cell＝130 單位）≈ 65.7mm。 */
export const BOARD_CELL_PITCH_MM = unitsToMm(vision.cell);
/** 格位磚面邊長 124 單位 ≈ 62.6mm。 */
export const BOARD_TILE_MM = unitsToMm(BOARD_TILE_UNITS);

/** 列印頁 A4 彩色棋盤：外框 194mm（含 14mm 留白帶兩側），棋盤 166mm（194−14×2），定位點落在留白帶內；50cm 大圖以 board-layout 為準。 */
export const BOARD_PRINT_A4_MM = 194;
export const BOARD_PRINT_INNER_MM = 166;
export const BOARD_PRINT_CELL_MM = Math.round((BOARD_PRINT_INNER_MM / 6) * 10) / 10;
/** A4 地圖四角 ArUco 定位點邊長（mm）；10mm 完整落入 14mm 留白帶（距棋盤邊 2mm），不遮地圖格位。 */
export const BOARD_CORNER_MARKER_MM = 10;
/** A4 外框留白帶寬（mm）：定位點垂直於棋盤邊的保留區。 */
export const BOARD_PRINT_MARGIN_MM = (BOARD_PRINT_A4_MM - BOARD_PRINT_INNER_MM) / 2;

// 玩家代表物：12mm 立方體（四人同格 2×2 並列、不互遮），2.5mm 黏合舌；展開圖 53×41mm，四張可同印一頁。
// 原 40mm 方塊僅適合 50cm 大圖（格面 62.6mm），在 A4 地圖（格距 29.2mm）會溢位，故縮小。
export const PIECE_EDGE_MM = 12;
export const PIECE_TAB_MM = 2.5;
export const PIECE_NET_WIDTH_MM = PIECE_EDGE_MM * 4 + PIECE_TAB_MM * 2;
export const PIECE_NET_HEIGHT_MM = PIECE_EDGE_MM * 3 + PIECE_TAB_MM * 2;

// GPU 紙片：30mm 見方，A4 5×6＝30 張；整版 190×260mm，留 8mm 列印邊界。
export const GPU_SHEET_COLUMNS = 5;
export const GPU_SHEET_ROWS = 6;
export const GPU_CHIP_MM = 30;
export const GPU_SHEET_WIDTH_MM = 190;
export const GPU_SHEET_HEIGHT_MM = 260;
export const GPU_SHEET_COUNT = GPU_SHEET_COLUMNS * GPU_SHEET_ROWS;

export interface GpuChipBox {
  index: number;
  x: number;
  y: number;
  size: number;
}

/** 5×6 晶片外框；格距扣除左右各 5mm，晶片再居中（最外緣距紙邊 8mm）。 */
export function gpuChipBoxes(): GpuChipBox[] {
  const marginX = 5;
  const marginTop = 18;
  const marginBottom = 5;
  const cellW = (GPU_SHEET_WIDTH_MM - marginX * 2) / GPU_SHEET_COLUMNS;
  const cellH = (GPU_SHEET_HEIGHT_MM - marginTop - marginBottom) / GPU_SHEET_ROWS;
  return Array.from({ length: GPU_SHEET_COUNT }, (_, i) => {
    const row = Math.floor(i / GPU_SHEET_COLUMNS);
    const col = i % GPU_SHEET_COLUMNS;
    return {
      index: i + 1,
      x: marginX + col * cellW + (cellW - GPU_CHIP_MM) / 2,
      y: marginTop + row * cellH + (cellH - GPU_CHIP_MM) / 2,
      size: GPU_CHIP_MM,
    };
  });
}
