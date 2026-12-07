// 工單 03：CV 事件 → 遊戲狀態的整合（node --test）
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { PHASE, createGame, rollDice, attachBoard } from "../js/core.js";
import { applyDetectedMove, isMoveForCurrentPlayer, isDiceMatch } from "../js/flow.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => JSON.parse(readFileSync(join(root, p), "utf8"));
const config = read("data/config.json");
const board = read("data/board.json");
const questions = read("data/questions.json");
const cards = read("data/cards.json");
const vision = read("data/vision.json");
const ctx = { config, board, questions, cards };
const newGame = () =>
  attachBoard(createGame({ players: ["A", "B"], config, board, cards, seed: 42 }), board);

function toMoving(s, tile) {
  const rolled = rollDice(s, config);
  return { ...rolled, dice: (tile - rolled.players[rolled.turnIndex].position + 24) % 24 || 24 };
}

test("只在 MOVING 階段接受辨識到的移動", () => {
  const s = newGame();
  assert.throws(() => applyDetectedMove(s, 5, ctx), /illegal transition/);
  assert.throws(() => applyDetectedMove({ ...s, phase: PHASE.QUIZ }, 5, ctx), /illegal transition/);
});

test("CV 棋子換格 → 更新位置並觸發格位事件", () => {
  const s = toMoving(newGame(), 1); // 填空格
  const next = applyDetectedMove(s, 1, ctx);
  assert.equal(next.players[0].position, 1);
  assert.equal(next.phase, PHASE.QUIZ);
  assert.ok(next.pending?.question);
});

test("手動確認使用同一邏輯，可覆蓋 CV 判斷到指定格", () => {
  const s = toMoving(newGame(), 2); // 算力站
  const next = applyDetectedMove(s, 2, ctx);
  assert.equal(next.players[0].position, 2);
  assert.equal(next.phase, PHASE.STATION);
  assert.equal(next.pending.tile.index, 2);
});

test("棋子仍在原格：不觸發事件，保持在 MOVING", () => {
  const s = toMoving(newGame(), 0);
  const next = applyDetectedMove(s, 0, ctx);
  assert.equal(next.phase, PHASE.MOVING);
  assert.equal(next.players[0].position, 0);
});

test("換手後不接受舊玩家的移動事件", () => {
  const s = newGame(); // WAIT_ROLL，B 的事件不該被接受
  assert.throws(() => applyDetectedMove(s, 7, ctx), /illegal transition/);
});

test("CV 路徑要求格位與骰子一致，手動覆蓋可指定任意格", () => {
  const s = toMoving(newGame(), 5); // 擲骰落在格 5
  assert.equal(isDiceMatch(s, 5, ctx), true);
  assert.equal(isDiceMatch(s, 4, ctx), false, "倒退一格不可被當成繞一圈");
  assert.throws(
    () => applyDetectedMove(s, 4, ctx, { requireDiceMatch: true }),
    /cv tile mismatch/
  );
  // 手動覆蓋（主持人確認）仍可指定任意格
  const manual = applyDetectedMove(s, 4, ctx);
  assert.equal(manual.players[0].position, 4);
  assert.equal(manual.phase, PHASE.CARD); // 格 4 是機會卡
});

test("isMoveForCurrentPlayer 只接受目前玩家的換格事件", () => {
  const s = newGame();
  assert.equal(isMoveForCurrentPlayer(s, 10, 0, vision), false, "原格不算移動");
  assert.equal(isMoveForCurrentPlayer(s, 10, 5, vision), true);
  assert.equal(isMoveForCurrentPlayer(s, 11, 5, vision), false, "非目前玩家不應觸發");
});
