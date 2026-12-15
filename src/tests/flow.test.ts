// Vitest：CV 事件 → 遊戲狀態的整合（20 格版；board.json 的 tiles 長度驅動）
import { test } from "vitest";
import assert from "node:assert/strict";
import { PHASE, createGame, rollDice, attachBoard } from "../lib/core";
import { applyDetectedMove, isMoveForCurrentPlayer, isDiceMatch } from "../lib/flow";
import { config, board, questions, cards, crises, vision } from "../lib/data";

const ctx = { config, board, questions, cards };
const SIZE = board.tiles.length;
const newGame = () =>
  attachBoard(createGame({ players: ["A", "B"], config, board, cards, crises, seed: 42 }), board);

function toMoving(s: any, tile: any) {
  const rolled = rollDice(s, config);
  return { ...rolled, dice: (tile - rolled.players[rolled.turnIndex].position + SIZE) % SIZE || SIZE };
}

test("只在 MOVING 階段接受辨識到的移動", () => {
  const s = newGame();
  assert.throws(() => applyDetectedMove(s, 5, ctx), /illegal transition/);
  assert.throws(() => applyDetectedMove({ ...s, phase: PHASE.QUIZ }, 5, ctx), /illegal transition/);
});

test("CV 代表物換格 → 更新位置並觸發格位事件", () => {
  const s = toMoving(newGame(), 1); // 題目格
  const next = applyDetectedMove(s, 1, ctx);
  assert.equal(next.players[next.turnIndex].position, 1);
  assert.equal(next.phase, PHASE.QUIZ);
  assert.ok(next.pending?.kind === "quiz");
});

test("手動確認使用同一邏輯，可覆蓋 CV 判斷到指定事件格", () => {
  const s = toMoving(newGame(), 2); // 事件格算力補給
  const next = applyDetectedMove(s, 2, ctx);
  assert.equal(next.players[0].position, 2);
  assert.equal(next.phase, PHASE.WAIT_ROLL); // 事件直接結算換手
  assert.equal(next.players[0].gpu, 3 + 2); // 算力補給 +2（換手後看原玩家）
});

test("代表物仍在原格：不觸發事件，保持在 MOVING", () => {
  const s = toMoving(newGame(), 0);
  const next = applyDetectedMove(s, 0, ctx);
  assert.equal(next.phase, PHASE.MOVING);
  assert.equal(next.players[next.turnIndex].position, 0);
});

test("換手後不接受舊玩家的移動事件", () => {
  const s = newGame(); // WAIT_ROLL
  assert.throws(() => applyDetectedMove(s, 7, ctx), /illegal transition/);
});

test("CV 路徑要求格位與骰子一致，手動覆蓋可指定任意格", () => {
  const s = toMoving(newGame(), 5); // 擲骰落在格 5（機會）
  assert.equal(isDiceMatch(s, 5, ctx), true);
  assert.equal(isDiceMatch(s, 4, ctx), false, "倒退一格不可被當成繞一圈");
  assert.throws(
    () => applyDetectedMove(s, 4, ctx, { requireDiceMatch: true }),
    /cv tile mismatch/
  );
  // 手動覆蓋（主持人確認）仍可指定任意格：格 4 是事件格停機維護
  const manual = applyDetectedMove(s, 4, ctx);
  assert.equal(manual.players[0].position, 4);
  assert.ok(manual.players[0].skipTurns >= 0);
});

test("isMoveForCurrentPlayer 只接受目前玩家的換格事件", () => {
  const s = newGame();
  assert.equal(isMoveForCurrentPlayer(s, 10, 0, vision), false, "原格不算移動");
  assert.equal(isMoveForCurrentPlayer(s, 10, 5, vision), true);
  assert.equal(isMoveForCurrentPlayer(s, 11, 5, vision), false, "非目前玩家不應觸發");
});

test("繞圈回到 GO 不給獎勵（經過起點無 GPU）", () => {
  // 玩家在格 18、骰 2 → 落格 0（GO）；GPU 不變、無過起點獎勵
  const s0 = newGame();
  const s = structuredClone(s0);
  const p0 = s.players[s.turnIndex];
  p0.position = 18;
  s.phase = "MOVING";
  s.dice = 2;
  const before = p0.gpu;
  const next = applyDetectedMove(s, 0, ctx, { requireDiceMatch: true });
  assert.equal(next.players[0].position, 0);
  assert.equal(next.players[0].gpu, before);
});
