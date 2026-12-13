// Vitest：合成夾具的參考偵測值與版面檢查（由 prototype/tests/aruco-detect 移植）
// fixture-detection.json 是「夾具宣告的參考值」，不是 npm opencv-js 的實測輸出。
// 真實 ArUco 辨識由 `pnpm run demo:cv` 在瀏覽器驗證；此處只做宣告值交叉核對。
import { test } from "vitest";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { fixture, fixtureDetection as golden, vision } from "../lib/data";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

test("參考偵測值含 4 個角標與 3 枚代表物", () => {
  assert.deepEqual(golden.ids.slice().sort((a: number, b: number) => a - b), [0, 1, 2, 3, 10, 11, 12]);
  assert.equal(golden.centers.length, golden.ids.length);
  assert.deepEqual(vision.cornerIds, [0, 1, 2, 3]);
  assert.deepEqual(vision.playerIds, [10, 11, 12, 13]);
});

test("參考值中心與夾具宣告交叉核對（非實測輸出）", () => {
  const centers = new Map(golden.ids.map((id: number, i: number) => [id, golden.centers[i]]));
  for (const [i, expected] of fixture.boardCorners.entries()) {
    assert.deepEqual(centers.get(i), expected, `角標 ${i}`);
  }
  for (const p of fixture.pieces) {
    assert.deepEqual(centers.get(p.id), p.center, `代表物 ${p.id}`);
  }
});

test("代表物中心與宣告格位對齊，標記尺寸欄位齊備", () => {
  assert.equal(typeof fixture.cornerMarkerSize, "number");
  assert.equal(typeof fixture.pieceMarkerSize, "number");
  // 6x6 順時針：0 右下、沿下邊往左 → 左邊往上 → 上邊往右 → 右邊往下
  const ring = (i: number) =>
    i <= 5 ? [5, 5 - i] : i <= 10 ? [10 - i, 0] : i <= 15 ? [0, i - 10] : [i - 15, 5];
  for (const p of fixture.pieces) {
    const [row, col] = ring(p.tile);
    assert.deepEqual(p.center, [
      fixture.boardOrigin[0] + (col + 0.5) * fixture.cell,
      fixture.boardOrigin[1] + (row + 0.5) * fixture.cell,
    ]);
  }
});

test("棋盤 SVG 角標有效包圍盒與 vision 中心一致，且在 viewBox 內", () => {
  const svg = readFileSync(join(root, "assets/board-layout.svg"), "utf8");
  const view = svg.match(/viewBox="0 0 (\d+) (\d+)"/);
  assert.ok(view);
  const size = Number(view[1]);
  const found = new Map<number, [number, number, number, number]>();
  for (const m of svg.matchAll(/data-marker-id="(\d)" transform="translate\((\d+),(\d+)\)"/g)) {
    const id = Number(m[1]); const x = Number(m[2]); const y = Number(m[3]);
    found.set(id, [x, y, x + 80, y + 80]);
  }
  assert.equal(found.size, 4, "角標應恰 4 個");
  for (const id of [0, 1, 2, 3]) {
    const [x0, y0, x1, y1] = found.get(id)!;
    assert.ok(x0 >= 0 && y0 >= 0 && x1 <= size && y1 <= size, `角標 ${id} 超出 viewBox`);
    const [cx, cy] = vision.cornerReference[id];
    assert.deepEqual([(x0 + x1) / 2, (y0 + y1) / 2], [cx, cy], `角標 ${id} 中心應等於 vision.cornerReference`);
  }
  for (const type of ["start", "quiz", "event", "chance", "fate", "jail"]) {
    assert.match(svg, new RegExp(`\\.tile-${type} rect \\{ fill:`));
  }
});

// 驗證 pnpm 版 opencv-js 的 ArUco API 與 vision.ts 使用的介面一致。
// npm 5.0 沒有 cv.calib3d 命名空間，改以前綴 API findHomography 提供等價能力。
// Emscripten 的 thenable default export 會被 Vitest 的 ESM interop 誤呼叫 then，
// 因此用 Node 原生載入（同瀏覽器打包前的真實套件）在子程序驗證。
// 注意：此測試只檢查 API 介面、不做影像辨識；真實辨識由 `pnpm run demo:cv` 驗證。
test("npm opencv-js 的 ArUco API 與 vision.ts 使用一致", () => {
  const script = `
    import cvModule from "@techstark/opencv-js";
    let cv;
    if (cvModule instanceof Promise) cv = await cvModule;
    else if (cvModule.Mat) cv = cvModule;
    else { await new Promise((resolve) => { cvModule.onRuntimeInitialized = resolve; }); cv = cvModule; }
    const keys = [
    "getPredefinedDictionary", "aruco_ArucoDetector", "aruco_DetectorParameters",
    "aruco_RefineParameters", "MatVector", "findHomography",
  ];
    console.log(JSON.stringify({
      mat: typeof cv.Mat,
      dict: cv.DICT_4X4_50,
      intAt: typeof cv.Mat.prototype.intAt,
      missing: keys.filter((k) => typeof cv[k] !== "function"),
    }));
  `;
  const out = execFileSync(process.execPath, ["--input-type=module", "-e", script], {
    cwd: process.cwd(),
    encoding: "utf8",
    timeout: 30000,
  });
  const result = JSON.parse(out.trim().split("\n").pop()!);
  assert.equal(result.mat, "function");
  assert.equal(result.dict, 0);
  assert.equal(result.intAt, "function");
  assert.deepEqual(result.missing, []);
}, 40000);
