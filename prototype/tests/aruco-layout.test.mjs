// 工單 01：ArUco 版面與測試夾具（node --test）
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const markers = JSON.parse(read("data/aruco-markers.json"));

test("字典含 4 個棋盤角標與 4 個玩家標記 ID", () => {
  assert.equal(markers.dictionary, "DICT_4X4_50");
  assert.deepEqual(markers.corners, [0, 1, 2, 3]);
  assert.deepEqual(markers.players, [10, 11, 12, 13]);
  for (const id of [...markers.corners, ...markers.players]) {
    assert.ok(markers.patterns[String(id)], `缺少標記 ${id} 的位元花樣`);
  }
});

test("每個標記是 6×6，且最外圈全黑（ArUco 邊框）", () => {
  for (const id of [...markers.corners, ...markers.players]) {
    const g = markers.patterns[String(id)];
    assert.equal(g.length, 6, `標記 ${id} 列數`);
    for (const row of g) {
      assert.equal(row.length, 6, `標記 ${id} 欄數`);
    }
    for (let i = 0; i < 6; i++) {
      assert.equal(g[0][i], 1, `標記 ${id} 上邊框`);
      assert.equal(g[5][i], 1, `標記 ${id} 下邊框`);
      assert.equal(g[i][0], 1, `標記 ${id} 左邊框`);
      assert.equal(g[i][5], 1, `標記 ${id} 右邊框`);
    }
  }
});

test("可列印棋盤 SVG 含 4 個角標與 24 格", () => {
  const svg = read("assets/board-layout.svg");
  for (const id of markers.corners) {
    assert.match(svg, new RegExp(`data-marker-id="${id}"`), `缺少角標 ${id}`);
  }
  for (let i = 0; i < 24; i++) {
    assert.match(svg, new RegExp(`data-tile-index="${i}"`), `缺少格位 ${i}`);
  }
  assert.match(svg, /viewBox=/);
});

test("四張棋子貼紙各有唯一 ID", () => {
  for (const id of markers.players) {
    const svg = read(`assets/piece-${id}.svg`);
    assert.match(svg, new RegExp(`data-marker-id="${id}"`));
    assert.match(svg, /viewBox=/);
  }
});

test("合成測試夾具存在且附期望格位", () => {
  const fixture = JSON.parse(read("data/fixture.json"));
  assert.ok(existsSync(join(root, fixture.image)), `找不到 ${fixture.image}`);
  assert.equal(fixture.boardCorners.length, 4);
  assert.ok(fixture.pieces.length >= 2);
  for (const p of fixture.pieces) {
    assert.ok(markers.players.includes(p.id), `未知玩家標記 ${p.id}`);
    assert.ok(p.tile >= 0 && p.tile < 24, `格位越界 ${p.tile}`);
  }
});
