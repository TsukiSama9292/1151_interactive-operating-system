// Vitest：玩家代表物規格（工單 04）— 四色＋編號＋底座形狀，顏色只用 token 名稱。
import { test } from "vitest";
import assert from "node:assert/strict";
import { PIECE_SPECS, pieceSpecFor } from "../lib/player-piece";

test("四個代表物：編號、顏色與底座形狀都互異", () => {
  assert.equal(PIECE_SPECS.length, 4);
  assert.deepEqual(PIECE_SPECS.map((piece) => piece.number), [1, 2, 3, 4]);
  assert.deepEqual(PIECE_SPECS.map((piece) => piece.colorLabel), ["電光粉", "霓青", "螢光黃綠", "電紫"]);
  assert.equal(new Set(PIECE_SPECS.map((piece) => piece.colorToken)).size, 4);
  assert.equal(new Set(PIECE_SPECS.map((piece) => piece.baseShape)).size, 4);
  assert.equal(new Set(PIECE_SPECS.map((piece) => piece.baseLabel)).size, 4);
  PIECE_SPECS.forEach((piece, i) => {
    assert.equal(piece.index, i);
    assert.equal(piece.number, piece.index + 1, "編號必須由索引派生，不得各自漂移");
    assert.equal(piece.colorToken, `--piece-${piece.number}`);
    assert.equal(piece.inkToken, `--piece-ink-${piece.number}`);
  });
});

test("模組內不寫死色值：所有顏色以設計 token 名稱表示", () => {
  const serialized = JSON.stringify(PIECE_SPECS);
  assert.doesNotMatch(serialized, /#[0-9a-f]{3,8}/i);
  assert.doesNotMatch(serialized, /rgba?\(/i);
  assert.doesNotMatch(serialized, /hsla?\(/i);
});

test("迷你探險員造型：四位頭飾互異（天線／圓頂／尖帽／水晶），底座形狀不變", () => {
  assert.deepEqual(PIECE_SPECS.map((piece) => piece.headgear), ["antenna", "dome", "cone-hat", "crystal"]);
  assert.deepEqual(PIECE_SPECS.map((piece) => piece.baseShape), ["square", "circle", "hex", "diamond"]);
});

test("pieceSpecFor 依玩家索引回傳規格，超出範圍明確報錯", () => {
  assert.equal(pieceSpecFor(0).number, 1);
  assert.equal(pieceSpecFor(3).colorToken, "--piece-4");
  assert.throws(() => pieceSpecFor(4), /4/);
  assert.throws(() => pieceSpecFor(-1), /-1/);
});
