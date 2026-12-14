// Vitest：3D 棋盤空間規格（工單 04）— 純計算，不碰 WebGL／DOM。
import { test } from "vitest";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  BOARD_SPACE_DEFAULTS, CAMERA_LIMITS, TILE_TYPE_TOKENS, cameraBounds, cameraCoverage, clampCamera,
  createBoardSpace, followCamera, homeCamera, introKeyframes, introProgress, lerpCamera,
  minimapLayout, projectTileAnchor, sampleCameraTrack, tileArAnchor, tileColorToken, walkPath,
} from "../lib/board-space";
import { ringCell } from "../lib/ui";
import { createProjector, tileScreenCenter } from "../lib/ar-render";
import type { CameraSpec } from "../lib/board-space";
import { board, fixture, vision as refs } from "../lib/data";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const space = createBoardSpace(board);
const close = (a: number, b: number) => Math.abs(a - b) < 1e-9;
const sameCamera = (a: { target: number[]; distance: number; pitch: number; yaw: number }, b: typeof a) =>
  a.target.every((value, i) => close(value, b.target[i])) &&
  close(a.distance, b.distance) && close(a.pitch, b.pitch) && close(a.yaw, b.yaw);

test("依 board.json 產生 20 格：座標、朝向、尺寸與資料格位一一對應", () => {
  assert.equal(space.tiles.length, board.tiles.length);
  assert.equal(space.side, board.size);
  const seen = new Set<string>();
  space.tiles.forEach((tile, i) => {
    const source = board.tiles[i];
    assert.equal(tile.index, source.index);
    assert.equal(tile.type, source.type);
    assert.equal(tile.name, source.name);
    assert.deepEqual([tile.row, tile.col], [ringCell(tile.index, space.side).row, ringCell(tile.index, space.side).col]);
    assert.equal(tile.position[1], BOARD_SPACE_DEFAULTS.elevation);
    assert.ok(tile.size[0] > 0 && tile.size[1] > 0);
    // 朝向必須是軸對齊邊法向量，旋轉為 0／90／180 度，避免斜切重疊。
    assert.ok(close(Math.abs(tile.outward[0]) + Math.abs(tile.outward[1]), 1), `格位 ${tile.index} 外法向量為單位軸向量`);
    assert.ok(close(Math.sin(tile.rotationY), tile.outward[0]), `格位 ${tile.index} 旋轉與外法向量一致 x`);
    assert.ok(close(Math.cos(tile.rotationY), tile.outward[1]), `格位 ${tile.index} 旋轉與外法向量一致 z`);
    assert.ok(Math.abs(Math.sin(tile.rotationY * 2)) < 1e-9, `格位 ${tile.index} 旋轉為 90 度倍數`);
    // 外法向量必須真的朝外：格位中心與外法向量的內積為正。
    assert.ok(tile.position[0] * tile.outward[0] + tile.position[2] * tile.outward[1] > 0, `格位 ${tile.index} 法向量朝外`);
    const key = tile.position.map((n) => n.toFixed(3)).join(",");
    assert.equal(seen.has(key), false, `格位 ${tile.index} 座標不得重複`);
    seen.add(key);
  });

  // 相鄰格磚不得重疊（含四角）。
  for (let i = 0; i < space.tiles.length; i++) {
    for (let j = i + 1; j < space.tiles.length; j++) {
      const a = space.tiles[i];
      const b = space.tiles[j];
      const overlapX = Math.abs(a.position[0] - b.position[0]) < (a.size[0] + b.size[0]) / 2 - 1e-9;
      const overlapZ = Math.abs(a.position[2] - b.position[2]) < (a.size[1] + b.size[1]) / 2 - 1e-9;
      assert.equal(overlapX && overlapZ, false, `格位 ${a.index} 與 ${b.index} 不得重疊`);
    }
  }
});

test("格位型別 → 設計 token：涵蓋六種型別且可對照", () => {
  const kinds = new Set(board.tiles.map((tile) => tile.type));
  for (const kind of kinds) {
    assert.match(tileColorToken(kind), /^--tile-/);
    assert.equal(tileColorToken(kind), TILE_TYPE_TOKENS[kind]);
  }
  assert.equal(tileColorToken("unknown"), "--c-accent");
  assert.equal(tileColorToken("toString"), "--c-accent", "原型鍵不得回傳非 token 值");
});

test("資料筆數不足、超出、索引重複或超出範圍時明確報錯", () => {
  const fewer = { size: 6, tiles: board.tiles.slice(0, 19) };
  assert.throws(() => createBoardSpace(fewer), /needs 20/);

  const extra = { size: 6, tiles: [...board.tiles, { ...board.tiles[0], index: 20 }] };
  assert.throws(() => createBoardSpace(extra), /needs 20/);

  const duplicate = {
    size: 6,
    tiles: board.tiles.map((tile) => (tile.index === 19 ? { ...tile, index: 18 } : tile)),
  };
  assert.throws(() => createBoardSpace(duplicate), /duplicated/);

  const outOfRange = {
    size: 6,
    tiles: board.tiles.map((tile) => (tile.index === 18 ? { ...tile, index: 20 } : tile)),
  };
  assert.throws(() => createBoardSpace(outOfRange), /out of range 0\.\.19/);

  assert.throws(() => createBoardSpace(board, { tileSize: 0 }), /tileSize/);
  assert.throws(() => createBoardSpace(board, { gap: -1 }), /gap/);
  assert.throws(() => createBoardSpace(board, { elevation: -1 }), /elevation/);
});

test("走路路徑：不含起點、含落點，可繞過 GO 環狀移動", () => {
  assert.deepEqual(walkPath(0, 3, 20), [1, 2, 3]);
  assert.deepEqual(walkPath(18, 4, 20), [19, 0, 1, 2]);
  assert.deepEqual(walkPath(19, 1, 20), [0]);
  assert.deepEqual(walkPath(7, 0, 20), []);
  assert.throws(() => walkPath(-1, 2, 20), /start/);
  assert.throws(() => walkPath(0, -1, 20), /steps/);
  assert.throws(() => walkPath(0, 1.5, 20), /steps/);
  assert.throws(() => walkPath(20, 1, 20), /start/);
});

test("相機規格：跟隨當前代表物、首頁視角在邊界內", () => {
  const bounds = cameraBounds(space);
  const home = homeCamera(space);
  assert.ok(home.distance >= bounds.minDistance && home.distance <= bounds.maxDistance);
  assert.ok(home.pitch >= bounds.minPitch && home.pitch <= bounds.maxPitch);

  const tile = space.byIndex[9];
  const follow = followCamera(space, 9);
  assert.deepEqual(follow.target, [tile.position[0], home.target[1], tile.position[2]]);
  assert.equal(follow.distance, home.distance);
  assert.equal(follow.pitch, home.pitch);
  assert.equal(follow.yaw, home.yaw);

  // 玩家調過視角後，跟隨只換目標點，保留玩家調過的距離／俯仰／水平角。
  const customBase: CameraSpec = { target: [1, 0, -1], distance: bounds.maxDistance, pitch: 1.1, yaw: 0.7 };
  const custom = followCamera(space, 9, customBase);
  assert.deepEqual(custom.target, [tile.position[0], customBase.target[1], tile.position[2]]);
  assert.equal(custom.distance, customBase.distance);
  assert.equal(custom.pitch, customBase.pitch);
  assert.equal(custom.yaw, customBase.yaw);

  assert.throws(() => followCamera(space, 20), /20/);
});

test("相機邊界夾取：越界值被夾住、不拋例外，缺值回到安全預設", () => {
  const bounds = cameraBounds(space);
  const clamped = clampCamera({ target: [999, -999, 999], distance: 0, pitch: 9, yaw: -9 }, bounds);
  assert.equal(clamped.distance, bounds.minDistance);
  assert.equal(clamped.pitch, bounds.maxPitch);
  assert.equal(clamped.target[0], bounds.panLimit);
  assert.equal(clamped.target[1], 0);
  assert.equal(clamped.target[2], bounds.panLimit);

  // Infinity 代表「無上限」：distance 夾到最大值、-Infinity 夾到最小值，都不拋例外。
  const far = clampCamera({ target: [0, 0, 0], distance: Infinity, pitch: 0, yaw: 0 }, bounds);
  assert.equal(far.distance, bounds.maxDistance);
  assert.equal(far.pitch, bounds.minPitch);

  const near = clampCamera({ target: [0, 0, 0], distance: -Infinity, pitch: Infinity, yaw: 0 }, bounds);
  assert.equal(near.distance, bounds.minDistance);
  assert.equal(near.pitch, bounds.maxPitch);
  assert.equal(near.yaw, 0);

  const nan = clampCamera({ target: [NaN, 1, NaN], distance: NaN, pitch: NaN, yaw: NaN }, bounds);
  assert.deepEqual(nan.target, [0, 1, 0]);
  assert.ok(Number.isFinite(nan.distance) && Number.isFinite(nan.pitch) && Number.isFinite(nan.yaw));

  assert.doesNotThrow(() => clampCamera(null, bounds));
  const fallback = clampCamera(null, bounds);
  assert.ok(fallback.distance >= bounds.minDistance && fallback.distance <= bounds.maxDistance);
});

test("相機過渡：t=0 與 t=1 分別是起點與終點，t 越界被夾住", () => {
  const from = homeCamera(space);
  const to = followCamera(space, 4);
  assert.ok(sameCamera(lerpCamera(from, to, 0), from));
  assert.ok(sameCamera(lerpCamera(from, to, 1), to));
  assert.ok(sameCamera(lerpCamera(from, to, -1), from));
  assert.ok(sameCamera(lerpCamera(from, to, 2), to));
  assert.ok(sameCamera(lerpCamera(from, to, NaN), from));
  const mid = lerpCamera(from, to, 0.5);
  assert.ok(close(mid.target[0], (from.target[0] + to.target[0]) / 2));
  assert.ok(close(mid.target[2], (from.target[2] + to.target[2]) / 2));
  assert.ok(close(mid.distance, (from.distance + to.distance) / 2));
});

test("舞台相機邊界：俯仰 15–75 度、距離 8–30、平移限於島嶼外環", () => {
  const bounds = cameraBounds(space);
  assert.equal(bounds.minDistance, 8);
  assert.equal(bounds.maxDistance, 30);
  assert.ok(close(bounds.minPitch, Math.PI / 12), "最小俯仰 15 度");
  assert.ok(close(bounds.maxPitch, (5 * Math.PI) / 12), "最大俯仰 75 度");
  assert.equal(bounds.panLimit, space.extent);
  assert.ok(CAMERA_LIMITS.fovDeg >= 38 && CAMERA_LIMITS.fovDeg <= 45, "fov 在 38–45");
});

test("首頁鏡頭讓棋盤佔畫面高度 62–72%（1600×1000 與 1024×768，扣除頂部列）", () => {
  const home = homeCamera(space);
  for (const [width, height] of [[1600, 1000 - 56], [1024, 768 - 56]]) {
    const coverage = cameraCoverage(space, home, { aspect: width / height });
    assert.ok(coverage.height >= 0.62 && coverage.height <= 0.72, `${width}×${height} 高度占比 ${coverage.height}`);
    assert.ok(coverage.width > 0.25 && coverage.width < 0.85, `${width}×${height} 寬度占比 ${coverage.width}`);
  }
});

test("建立鏡頭：低角度水面 → 拉高 → 首頁，關鍵影格都在邊界內", () => {
  const frames = introKeyframes(space);
  const home = homeCamera(space);
  const bounds = cameraBounds(space);
  assert.ok(frames.length >= 3);
  assert.equal(frames[0].at, 0);
  assert.equal(frames.at(-1)!.at, 1);
  assert.ok(frames[0].camera.pitch < home.pitch, "起點是低角度");
  assert.ok(frames[0].camera.distance > home.distance, "起點離棋盤較遠");
  assert.ok(sameCamera(frames.at(-1)!.camera, home), "終點是首頁視角");
  for (const frame of frames) {
    assert.ok(frame.camera.distance >= bounds.minDistance && frame.camera.distance <= bounds.maxDistance);
    assert.ok(frame.camera.pitch >= bounds.minPitch && frame.camera.pitch <= bounds.maxPitch);
  }
  assert.ok(sameCamera(sampleCameraTrack(frames, 0), frames[0].camera));
  assert.ok(sameCamera(sampleCameraTrack(frames, 1), frames.at(-1)!.camera));
  const mid = sampleCameraTrack(frames, 0.5);
  assert.ok(mid.pitch > frames[0].camera.pitch && mid.pitch < home.pitch, "中段介於起點與終點");
  assert.ok(sameCamera(sampleCameraTrack(frames, -1), frames[0].camera));
  assert.ok(sameCamera(sampleCameraTrack(frames, 2), frames.at(-1)!.camera));
});

test("建立鏡頭進度：預設 2 秒、越界夾取、單調不倒退", () => {
  assert.equal(introProgress(0), 0);
  assert.equal(introProgress(-500), 0);
  assert.ok(Math.abs(introProgress(1000) - 0.5) < 1e-9);
  assert.equal(introProgress(2000), 1);
  assert.equal(introProgress(5000), 1);
  assert.equal(introProgress(NaN), 0);
  let previous = 0;
  for (let ms = 0; ms <= 2000; ms += 100) {
    const value = introProgress(ms);
    assert.ok(value >= previous, `進度不得倒退（${ms}ms）`);
    previous = value;
  }
});

test("跟隨鏡頭推近代表物，距離不越界；未指定時沿用玩家視角", () => {
  const home = homeCamera(space);
  const bounds = cameraBounds(space);
  const tile = space.byIndex[9];
  const near = followCamera(space, 9, home, { distanceScale: 0.72 });
  assert.deepEqual(near.target, [tile.position[0], home.target[1], tile.position[2]]);
  assert.ok(near.distance < home.distance, "跟隨會推近");
  assert.ok(near.distance >= bounds.minDistance, "推近不低於最小距離");
  assert.equal(near.pitch, home.pitch);
  assert.equal(near.yaw, home.yaw);

  const tight = followCamera(space, 9, { ...home, distance: bounds.minDistance }, { distanceScale: 0.5 });
  assert.equal(tight.distance, bounds.minDistance, "推近後仍被夾在邊界內");
});

test("回焦：lerpCamera 從跟隨視角回到進場前視角，端點與中途都在邊界內", () => {
  const home = homeCamera(space);
  const followed = followCamera(space, 9, home, { distanceScale: 0.72 });
  const bounds = cameraBounds(space);
  assert.ok(sameCamera(lerpCamera(home, followed, 0), home), "起點是玩家進場前的視角");
  assert.ok(sameCamera(lerpCamera(home, followed, 1), followed), "終點是跟隨視角");
  const mid = lerpCamera(followed, home, 0.5);
  assert.ok(mid.distance > followed.distance && mid.distance < home.distance, "回焦途中距離遞增");
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    const spec = clampCamera(lerpCamera(followed, home, t), bounds);
    assert.ok(spec.distance >= bounds.minDistance && spec.distance <= bounds.maxDistance);
    assert.ok(spec.pitch >= bounds.minPitch && spec.pitch <= bounds.maxPitch);
  }
});

test("小地圖座標：每格中心與尺寸由同一份格位資料派生", () => {
  const cells = minimapLayout(space);
  assert.equal(cells.length, space.tiles.length);
  for (const cell of cells) {
    const tile = space.byIndex[cell.index];
    assert.equal(cell.type, tile.type);
    assert.equal(cell.row, tile.row);
    assert.equal(cell.col, tile.col);
    assert.ok(cell.x > 0 && cell.x < 1);
    assert.ok(cell.y > 0 && cell.y < 1);
    assert.equal(cell.size, 1 / space.side);
    assert.equal(cell.x, (tile.col + 0.5) / space.side);
    assert.equal(cell.y, (tile.row + 0.5) / space.side);
  }
  // 棋盤方向：row 0 在上、col 0 在左（與 2D 棋盤一致）。
  const bottomLeft = cells.find((cell) => space.byIndex[cell.index].row === space.side - 1 && space.byIndex[cell.index].col === 0)!;
  const topRight = cells.find((cell) => space.byIndex[cell.index].row === 0 && space.byIndex[cell.index].col === space.side - 1)!;
  assert.ok(bottomLeft.y > topRight.y);
  assert.ok(bottomLeft.x < topRight.x);
});

test("AR 錨定沿用四角定位的棋盤座標，與 ar-render 同一套公式", () => {
  for (const tile of space.tiles) {
    const anchor = tileArAnchor(tile, refs);
    assert.deepEqual(anchor, [
      refs.boardOrigin[0] + (tile.col + 0.5) * refs.cell,
      refs.boardOrigin[1] + (tile.row + 0.5) * refs.cell,
    ]);
  }
});

test("AR 投影介面：3D 格位經投影器轉為影像座標，缺投影器回 null", () => {
  const identity = (x: number, y: number) => [x, y];
  for (const tile of space.tiles) {
    assert.deepEqual(projectTileAnchor(tile, identity, refs), tileArAnchor(tile, refs));
  }
  assert.equal(projectTileAnchor(space.byIndex[0], null, refs), null);
  assert.equal(projectTileAnchor(space.byIndex[0], () => null, refs), null);
});

test("AR 投影與 ar-render 的四角定位完全一致（不是只驗證公式自己）", () => {
  const project = createProjector(fixture.boardCorners, refs);
  assert.ok(project, "測試夾具的四角應能建立投影器");
  for (const tile of space.tiles) {
    assert.deepEqual(
      projectTileAnchor(tile, project, refs),
      tileScreenCenter(tile.index, project, refs),
      `格位 ${tile.index} 的 3D 錨定與 tileScreenCenter 相同`
    );
  }
});

test("空間規格模組維持純計算：不 import React／Three／Next，也不碰 DOM 或相機", () => {
  for (const path of ["src/lib/board-space.ts", "src/lib/player-piece.ts"]) {
    const source = readFileSync(join(root, path), "utf8");
    assert.doesNotMatch(source, /from\s+["'](react|react-dom|three|next)(\/[^"']*)?["']/, `${path} 不得 import 框架或 WebGL`);
    assert.doesNotMatch(source, /\b(window|document|navigator|localStorage|getUserMedia|HTMLCanvasElement)\b/, `${path} 不得碰 DOM／相機`);
  }
});
