// @vitest-environment jsdom
// Vitest + Testing Library：列印素材頁契約（工單 10）
import { readFileSync } from "node:fs";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import PrintPage from "../app/print/page";
import GpuSheet from "../components/GpuSheet";
import { arucoMarkers, config, vision } from "../lib/data";
import { PIECE_SPECS } from "../lib/player-piece";
import {
  BOARD_CELL_PITCH_MM,
  BOARD_CORNER_MARKER_MM,
  BOARD_PRINT_CELL_MM,
  BOARD_TILE_MM,
  GPU_CHIP_MM,
  GPU_SHEET_COLUMNS,
  GPU_SHEET_COUNT,
  GPU_SHEET_HEIGHT_MM,
  GPU_SHEET_ROWS,
  GPU_SHEET_WIDTH_MM,
  PIECE_EDGE_MM,
  PIECE_NET_HEIGHT_MM,
  PIECE_NET_WIDTH_MM,
  PIECE_TAB_MM,
  gpuChipBoxes,
} from "../lib/printables";

afterEach(cleanup);

test("列印頁提供四張展開圖，玩家編號與 ArUco 10–13 一一對應", () => {
  const { container } = render(<PrintPage />);
  const nets = Array.from(container.querySelectorAll<SVGSVGElement>("svg[data-piece-number]"));

  expect(nets).toHaveLength(PIECE_SPECS.length);
  expect(nets.map((net) => Number(net.dataset.pieceNumber))).toEqual([1, 2, 3, 4]);
  expect(nets.map((net) => Number(net.dataset.markerId))).toEqual(arucoMarkers.players);
  expect(arucoMarkers.players).toEqual(vision.playerIds);
});

test("每張展開圖有六面、四個黏合舌、九條摺線與完整 ArUco 圖樣", () => {
  const { container } = render(<PrintPage />);
  const nets = Array.from(container.querySelectorAll<SVGSVGElement>("svg[data-piece-number]"));
  const e = PIECE_EDGE_MM;
  const expectedFolds = [
    [e, 0, e * 2, 0],
    [e, e, e * 2, e],
    [e, e * 2, e * 2, e * 2],
    [e, e * 3, e * 2, e * 3],
    [0, e, 0, e * 2],
    [e, e, e, e * 2],
    [e * 2, e, e * 2, e * 2],
    [e * 3, e, e * 3, e * 2],
    [e * 4, e, e * 4, e * 2],
  ];

  for (const net of nets) {
    const markerId = Number(net.dataset.markerId);
    const pattern = arucoMarkers.patterns[String(markerId)];
    expect(pattern).toBeDefined();
    expect(net.querySelectorAll("[data-net-faces] rect")).toHaveLength(6);
    expect(net.querySelectorAll("[data-net-tabs] polygon")).toHaveLength(4);
    expect(net.querySelectorAll("[data-net-labels] text")).toHaveLength(5);
    // 側面「玩家 N」為細體小字且完整落在面內：字高 ≤ 邊長 1/4、字重 300。
    const labelsGroup = net.querySelector("[data-net-labels]");
    expect(Number(labelsGroup?.getAttribute("font-size"))).toBeLessThanOrEqual(e / 4);
    expect(labelsGroup?.getAttribute("font-weight")).toBe("300");

    const folds = Array.from(net.querySelectorAll("[data-net-folds] .net-fold-dash")).map((line) =>
      ["x1", "y1", "x2", "y2"].map((attribute) => Number(line.getAttribute(attribute)))
    );
    expect(folds).toEqual(expectedFolds);

    const cells = Array.from(net.querySelectorAll("[data-marker-grid] rect"));
    expect(cells).toHaveLength(36);
    const black = cells.filter((cell) => cell.classList.contains("net-marker-bit--on"));
    expect(black).toHaveLength(pattern.flat().filter(Boolean).length);
  }
});

test("GPU 整版為 5×6＝30 格，每格 30mm、編號連續且都在版內", () => {
  const { container } = render(<GpuSheet />);
  const chips = Array.from(container.querySelectorAll("[data-gpu-index]"));

  expect(chips).toHaveLength(30);
  expect(chips.map((chip) => Number(chip.getAttribute("data-gpu-index")))).toEqual(
    Array.from({ length: 30 }, (_, index) => index + 1)
  );
  expect(container.querySelector("svg")?.getAttribute("data-gpu-sheet")).toBe("30");
  expect(chips.every((chip) => chip.textContent?.includes("GPU"))).toBe(true);
  expect(GPU_SHEET_COLUMNS * GPU_SHEET_ROWS).toBe(30);
  expect(container.querySelectorAll(".gpu-cut")).toHaveLength(30);

  const boxes = gpuChipBoxes();
  expect(new Set(boxes.map((box) => box.x)).size).toBe(GPU_SHEET_COLUMNS);
  expect(new Set(boxes.map((box) => box.y)).size).toBe(GPU_SHEET_ROWS);
  for (const box of boxes) {
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.size).toBeLessThanOrEqual(GPU_SHEET_WIDTH_MM);
    expect(box.y + box.size).toBeLessThanOrEqual(GPU_SHEET_HEIGHT_MM);
  }
});

test("實體尺寸定案：A4 方塊 15mm 可四人同格並列、GPU 30mm，整版符合 A4 8mm 邊界", () => {
  const { container } = render(<PrintPage />);
  const text = container.textContent ?? "";

  expect(PIECE_EDGE_MM).toBe(12);
  expect(PIECE_TAB_MM).toBe(2.5);
  expect(PIECE_NET_WIDTH_MM).toBe(PIECE_EDGE_MM * 4 + PIECE_TAB_MM * 2);
  expect(PIECE_NET_HEIGHT_MM).toBe(PIECE_EDGE_MM * 3 + PIECE_TAB_MM * 2);
  expect(GPU_CHIP_MM).toBe(30);
  expect(GPU_SHEET_COUNT).toBe(config.gpuTotal);
  expect(GPU_SHEET_WIDTH_MM).toBe(190);
  expect(GPU_SHEET_HEIGHT_MM).toBe(260);
  expect(GPU_SHEET_WIDTH_MM + 16).toBeLessThanOrEqual(210);
  expect(GPU_SHEET_HEIGHT_MM + 16).toBeLessThanOrEqual(297);

  // 500mm 棋盤、990 單位版面、130 單位格距、124 單位磚面。
  expect(BOARD_CELL_PITCH_MM).toBe(65.7);
  expect(BOARD_PRINT_CELL_MM).toBe(27.7);
  expect(PIECE_EDGE_MM * 2).toBeLessThanOrEqual(BOARD_PRINT_CELL_MM);
  expect(container.querySelectorAll("[data-corner-marker]")).toHaveLength(4);
  // 定位點完整落在 14mm 留白帶內（10mm + 距邊 2mm < 14mm），不遮地圖。
  expect(BOARD_CORNER_MARKER_MM).toBe(10);
  // 地圖只有起點下方一個向左小箭頭（其餘格位不畫箭頭）。
  expect(container.querySelectorAll("[data-direction-arrows]")).toHaveLength(1);
  expect(container.querySelectorAll("[data-direction-from]")).toHaveLength(1);
  expect(container.querySelector("[data-direction-start='true']")).not.toBeNull();
  expect(BOARD_TILE_MM).toBe(62.6);
  expect(PIECE_EDGE_MM).toBeLessThan(BOARD_TILE_MM);

  expect(text).toContain(`${PIECE_EDGE_MM} mm 立方體`);
  expect(text).toContain(`${PIECE_NET_WIDTH_MM} × ${PIECE_NET_HEIGHT_MM} mm`);
  expect(text).toContain(`${GPU_CHIP_MM} × ${GPU_CHIP_MM} mm`);
  expect(text).toContain("5×6＝30 張");
  expect(text).toContain(`格距約 ${BOARD_CELL_PITCH_MM} mm`);
  expect(container.querySelector(".print-board-map")?.getAttribute("src")).toBe("/assets/board-map-print.jpg");
});

test("列印頁可回到遊戲，列印按鈕與操作列標記為不列印", () => {
  render(<PrintPage />);
  expect(screen.getByRole("link", { name: "回到遊戲" })).toHaveAttribute("href", "/");
  expect(screen.getByRole("button", { name: "列印素材" })).toBeInTheDocument();

  const actions = document.querySelector(".print-actions");
  expect(actions?.classList.contains("no-print")).toBe(true);
});

test("列印樣式省紙彩色：A4、地圖滿版、展開圖兩張一頁、紙面不印說明文字", () => {
  const css = readFileSync("src/styles/app.css", "utf8");
  expect(css).toMatch(/@page\s*\{[^}]*size:\s*A4 portrait[^}]*margin:\s*8mm/);
  expect(css).toContain("@media print");
  expect(css).toContain(".no-print { display: none !important; }");
  expect(css).toContain(".print-sheet-grid--pair");
  expect(css).toContain("page-break-after: always");
  expect(css).toContain(".print-header, .print-specs");
  expect(css).toContain(".print-board-map");
  expect(css).toContain("print-color-adjust: exact");
  expect(css).toContain(".gpu-cut");
  // 展開圖側面「玩家 N」是成品識別文字，列印時保留印出（不得被 display:none 隱藏）。
  expect(css).not.toContain(".piece-net .net-labels { display: none");
  expect(css).toContain(".piece-net .net-labels { display: block !important; }");
});
