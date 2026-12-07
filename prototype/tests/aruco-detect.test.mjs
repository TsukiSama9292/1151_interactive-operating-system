// 工單 01：用本機 opencv.js 對合成夾具執行真正的 ArUco 偵測（node --test）
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const fixture = JSON.parse(readFileSync(join(root, "data/fixture.json"), "utf8"));
const require = createRequire(import.meta.url);
const cv = require(join(root, "vendor/opencv.js"));

async function ready() {
  const deadline = Date.now() + 15000;
  while (typeof cv.aruco_ArucoDetector !== "function") {
    if (Date.now() > deadline) throw new Error("OpenCV.js WASM 初始化逾時");
    await new Promise((r) => setTimeout(r, 20));
  }
}

test("本機 opencv.js 從合成夾具讀出 7 個標記 ID", async () => {
  await ready();
  const raw = readFileSync(join(root, fixture.gray));
  assert.equal(raw.length, fixture.width * fixture.height, "灰階 raw 尺寸與宣告不符");
  const mat = cv.matFromArray(fixture.height, fixture.width, cv.CV_8UC1, new Uint8Array(raw));
  const dict = cv.getPredefinedDictionary(cv.DICT_4X4_50);
  const detector = new cv.aruco_ArucoDetector(
    dict,
    new cv.aruco_DetectorParameters(),
    new cv.aruco_RefineParameters(10, 3, true)
  );
  const corners = new cv.MatVector();
  const ids = new cv.Mat();
  detector.detectMarkers(mat, corners, ids);
  const found = [];
  const centers = new Map();
  for (let i = 0; i < ids.rows; i++) {
    const id = ids.intAt(i, 0);
    found.push(id);
    const rawPts = corners.get(i).data;
    const pts = new Float32Array(rawPts.buffer, rawPts.byteOffset, 8);
    let cx = 0, cy = 0;
    for (let k = 0; k < 4; k++) {
      cx += pts[k * 2];
      cy += pts[k * 2 + 1];
    }
    centers.set(id, [cx / 4, cy / 4]);
  }
  assert.deepEqual(found.sort((a, b) => a - b), [0, 1, 2, 3, 10, 11, 12]);
  // 影像中的標記中心必須與夾具宣告一致（防止 PNG / gray 不同步）
  for (const [i, expected] of fixture.boardCorners.entries()) {
    const actual = centers.get(i);
    assert.ok(Math.abs(actual[0] - expected[0]) < 4 && Math.abs(actual[1] - expected[1]) < 4, `角標 ${i} 中心偏移`);
  }
  for (const p of fixture.pieces) {
    const actual = centers.get(p.id);
    assert.ok(Math.abs(actual[0] - p.center[0]) < 4 && Math.abs(actual[1] - p.center[1]) < 4, `棋子 ${p.id} 中心偏移`);
  }
  corners.delete();
  ids.delete();
  mat.delete();
});

test("棋子中心與宣告格位對齊，標記尺寸欄位齊備", () => {
  assert.equal(typeof fixture.cornerMarkerSize, "number");
  assert.equal(typeof fixture.pieceMarkerSize, "number");
  const ring = (i) =>
    i <= 6 ? [6, i] : i <= 12 ? [12 - i, 6] : i <= 18 ? [0, 18 - i] : [i - 18, 0];
  for (const p of fixture.pieces) {
    const [row, col] = ring(p.tile);
    const cx = fixture.boardOrigin[0] + (col + 0.5) * fixture.cell;
    const cy = fixture.boardOrigin[1] + (row + 0.5) * fixture.cell;
    assert.deepEqual(p.center, [cx, cy], `棋子 ${p.id} 中心未對齊格位 ${p.tile}`);
  }
});

test("棋盤 SVG 的角標包圍盒完全落在 viewBox 內，且格位有可見填色", () => {
  const svg = readFileSync(join(root, "assets/board-layout.svg"), "utf8");
  const view = svg.match(/viewBox="0 0 (\d+) (\d+)"/);
  assert.ok(view, "缺少 viewBox");
  const size = Number(view[1]);
  for (const m of svg.matchAll(/translate\((\d+),(\d+)\)[\s\S]*?data-marker-id="\d"/g)) {
    assert.ok(Number(m[1]) >= 0 && Number(m[1]) + 120 <= size, `角標 x 越界: ${m[1]}`);
    assert.ok(Number(m[2]) >= 0 && Number(m[2]) + 120 <= size, `角標 y 越界: ${m[2]}`);
  }
  for (const type of ["start", "quiz", "station", "chance", "fate", "charging"]) {
    assert.match(svg, new RegExp(`\\.tile-${type} rect \\{ fill:`), `${type} 格位缺少填色`);
  }
  assert.match(svg, /\.tile text \{ fill:/, "格位文字缺少填色");
});
