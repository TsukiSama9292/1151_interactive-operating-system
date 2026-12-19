// Vitest：ArUco 版面與測試夾具（由 prototype/tests/aruco-layout 移植）
import { test } from "vitest";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { arucoMarkers as markers, board, fixture } from "../lib/data";
import { themeForTile } from "../lib/tile-models";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p: string) => readFileSync(join(root, p), "utf8");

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

test("可列印棋盤 SVG 含 4 個角標與 20 格（6x6、500mm）", () => {
  const svg = read("assets/board-layout.svg");
  for (const id of markers.corners) {
    assert.match(svg, new RegExp(`data-marker-id="${id}"`), `缺少角標 ${id}`);
  }
  for (let i = 0; i < 20; i++) {
    assert.match(svg, new RegExp(`data-tile-index="${i}"`), `缺少格位 ${i}`);
  }
  assert.match(svg, /viewBox="0 0 990 990"/);
  assert.match(svg, /width="500mm"/);
});

test("列印棋盤同步 13 款格磚主題：每格 data-theme 與 3D 主題規格一致（工單 17）", () => {
  const svg = read("assets/board-layout.svg");
  const expected = new Map(board.tiles.map((t) => [t.index, themeForTile(t).themeId]));
  const found = [...svg.matchAll(/data-tile-index="(\d+)"[^>]*data-theme="([^"]+)"/g)]
    .map((m) => [Number(m[1]), m[2]] as const);
  assert.equal(found.length, 20, "20 格都要標 data-theme");
  for (const [index, themeId] of found) {
    assert.equal(themeId, expected.get(index), `格 ${index} 主題`);
  }
  assert.equal(new Set(found.map(([, t]) => t)).size, 13, "13 款主題齊備");
});

test("列印棋盤每格嵌入格位插畫：20 格各一張 data-URI JPEG 且圓角裁切齊備", () => {
  const svg = read("assets/board-layout.svg");
  const groups = [...svg.matchAll(/data-tile-index="(\d+)"[\s\S]*?(?=<g data-tile-index=|<g data-marker-id=)/g)];
  assert.equal(groups.length, 20, "20 格群組");
  for (const group of groups) {
    const index = group[1];
    assert.match(group[0], /<image[^>]*href="data:image\/jpeg;base64,/, `格 ${index} 缺內嵌插畫`);
    assert.match(group[0], new RegExp(`clip-path="url\\(#tileclip-${index}\\)"`), `格 ${index} 缺圓角裁切`);
    // 內嵌圖應為列印解析度（768px 等比），解碼後量測 JPEG 長邊核對。
    const b64 = group[0].match(/data:image\/jpeg;base64,([A-Za-z0-9+/=]+)/)?.[1] ?? "";
    const buf = Buffer.from(b64, "base64");
    let longEdge = 0;
    for (let i = 2; i < buf.length - 9;) {
      if (buf[i] !== 0xff) { i += 1; continue; }
      const marker = buf[i + 1];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        longEdge = Math.max(buf.readUInt16BE(i + 5), buf.readUInt16BE(i + 7));
        break;
      }
      i += 2 + buf.readUInt16BE(i + 2);
    }
    assert.equal(longEdge, 768, `格 ${index} 內嵌插畫長邊`);
  }
  assert.equal((svg.match(/<clipPath id="tileclip-\d+"/g) ?? []).length, 20, "裁切定義 20 份");
});

test("四張代表物貼紙：唯一 ID、頂面落在摺線內、側面含玩家編號", () => {
  for (const id of markers.players) {
    const svg = read(`assets/piece-${id}.svg`);
    assert.match(svg, new RegExp(`data-marker-id="${id}"`));
    assert.match(svg, /viewBox="0 0 340 340"/);
    // 頂面 ArUco 有效包圍盒應落在摺線框 (75,75)-(265,265) 內
    const m = svg.match(/data-marker-id="\d+" transform="translate\((\d+),(\d+)\)"/);
    assert.ok(m, `代表物 ${id} 缺頂面標記`);
    const [x, y] = [Number(m[1]), Number(m[2])];
    assert.ok(x >= 75 && y >= 75 && x + 160 <= 265 && y + 160 <= 265, `代表物 ${id} 頂面超出摺線`);
    // 四側面玩家編號（上下 + 左右旋轉）至少出現 4 次
    assert.ok((svg.match(/<text/g) ?? []).length >= 4, `代表物 ${id} 側面文字不足`);
    const label = `玩家 ${id - 9}`;
    assert.equal((svg.match(new RegExp(`>${label}<`, "g")) ?? []).length, 4, `代表物 ${id} 應有四個「${label}」側面標籤`);
    assert.match(svg, /stroke-dasharray/);
  }
});

test("合成測試夾具存在且附期望格位", () => {
  assert.ok(existsSync(join(root, fixture.image)), `找不到 ${fixture.image}`);
  assert.equal(fixture.boardCorners.length, 4);
  assert.ok(fixture.pieces.length >= 2);
  for (const p of fixture.pieces) {
    assert.ok(markers.players.includes(p.id), `未知玩家標記 ${p.id}`);
    assert.ok(p.tile >= 0 && p.tile < 20, `格位越界 ${p.tile}`);
  }
});
