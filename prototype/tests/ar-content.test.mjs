// 工單 05：AR 內容規格（node --test）
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createProjector } from "../js/ar-render.js";
import { stationSpecs, tileIndicatorSpecs, effectSpec } from "../js/ar-content.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => JSON.parse(readFileSync(join(root, p), "utf8"));
const board = read("data/board.json");
const fixture = read("data/fixture.json");
const refs = read("data/vision.json");
const project = createProjector(fixture.boardCorners, refs);

test("算力站模型規格：每站一座，擁有者由玩家狀態決定", () => {
  const players = [
    { id: 10, stations: [2, 7] },
    { id: 11, stations: [11] },
    { id: 12, stations: [] },
  ];
  const before = JSON.stringify(players);
  const specs = stationSpecs(board, players, project, refs);
  assert.equal(specs.length, board.tiles.filter((t) => t.type === "station").length);
  assert.deepEqual(specs.map((s) => s.tile), [2, 7, 11, 15, 20, 22]);
  assert.equal(specs.find((s) => s.tile === 7).owner, 0);
  assert.equal(specs.find((s) => s.tile === 11).owner, 1);
  assert.equal(specs.find((s) => s.tile === 22).owner, null);
  assert.ok(specs.every((s) => s.position.length === 2));
  assert.equal(JSON.stringify(players), before, "不得修改輸入");
});

test("缺少 stations 欄位（CV 格位事件）時不拋例外", () => {
  const cvTiles = [{ id: 10, tile: 2 }, { id: 11, tile: 7 }];
  const specs = stationSpecs(board, cvTiles, project, refs);
  assert.equal(specs.length, 6);
  assert.ok(specs.every((s) => s.owner === null));
});

test("格位型別指示：24 格各有可辨識型別（同時有圖示與文字標籤）", () => {
  const specs = tileIndicatorSpecs(board, project, refs);
  assert.equal(specs.length, 24);
  for (const spec of specs) {
    assert.ok(spec.icon, `格位 ${spec.tile} 缺圖示`);
    assert.ok(spec.label, `格位 ${spec.tile} 缺文字標籤`);
    assert.equal(spec.kind, board.tiles[spec.tile].type);
  }
});

test("答題／抽卡特效：動畫可跳過，減少動態效果時直接切換狀態", () => {
  const correct = effectSpec("quizCorrect", { reducedMotion: false });
  const wrong = effectSpec("quizWrong", { reducedMotion: false });
  const card = effectSpec("card", { reducedMotion: false });
  assert.equal(correct.animated, true);
  assert.equal(wrong.animated, true);
  assert.equal(card.animated, true);
  assert.notEqual(correct.icon, wrong.icon, "答對答錯不能只靠顏色");
  assert.equal(effectSpec("quizCorrect", { reducedMotion: true }).animated, false);
  assert.equal(effectSpec("card", { reducedMotion: true }).animated, false);
  assert.ok(correct.icon && correct.label && card.icon && card.label, "特效需有圖示與文字");
});

test("特效規格不包含阻塞旗標（不中斷狀態機）", () => {
  for (const kind of ["quizCorrect", "quizWrong", "card"]) {
    const spec = effectSpec(kind, { reducedMotion: false });
    assert.equal("blocking" in spec, false);
    assert.ok(typeof spec.duration === "number" && spec.duration > 0);
  }
});
