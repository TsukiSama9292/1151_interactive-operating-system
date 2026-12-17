// Vitest：撤回快照堆疊（工單 03）— 純資料，不碰 DOM。
import { test } from "vitest";
import assert from "node:assert/strict";
import {
  PHASE, attachBoard, createGame, gpuCensus, movePlayer, resolveQuiz, rollDice, triggerTile,
} from "../lib/core";
import { config, board, cards, crises, questions } from "../lib/data";
import { popSnapshot, pushSnapshot, sealSnapshots, snapshotOf, undoStatus } from "../lib/undo";
import type { GameState } from "../lib/types";

const newGame = (names = ["A", "B"], seed = 42) =>
  attachBoard(createGame({ players: names, config, board, cards, crises, seed }), board);

const rollTo = (state: GameState, tile: number) => {
  const s = structuredClone(state);
  s.players[s.turnIndex].position = tile;
  s.phase = PHASE.TRIGGER;
  return s;
};

const setGpu = (state: GameState, index: number, gpu: number) => {
  state.bank -= gpu - state.players[index].gpu;
  state.players[index].gpu = gpu;
  return state;
};

test("快照上限：最多保留最近 12 步，最舊的一筆被丟棄", () => {
  let stack: GameState[] = [];
  for (let i = 0; i < config.undoDepth + 3; i++) {
    stack = pushSnapshot(stack, { ...newGame(), rngIndex: i }, config.undoDepth);
  }
  assert.equal(stack.length, config.undoDepth);
  assert.equal(stack[0].rngIndex, 3);
  assert.equal(stack[stack.length - 1].rngIndex, config.undoDepth + 2);
});

test("snapshotOf 去掉顯示層 _board 與 savedAt，只留可序列化狀態", () => {
  const snapshot = snapshotOf({ ...newGame(), savedAt: 123 } as GameState & { savedAt: number });
  assert.equal((snapshot as any)._board, undefined);
  assert.equal((snapshot as any).savedAt, undefined);
  assert.doesNotThrow(() => JSON.stringify(snapshot));
});

test("換手封印以 turnSeq 為準：跳過回合後同一位玩家的上一輪快照仍被丟棄", () => {
  const firstA = { ...newGame(), turnIndex: 0, turnSeq: 0 };
  const b = { ...newGame(), turnIndex: 1, turnSeq: 1 };
  const secondA = { ...newGame(), turnIndex: 0, turnSeq: 2 };
  const stack = [snapshotOf(firstA), snapshotOf(b), snapshotOf(secondA)];
  const sealed = sealSnapshots(stack, 2);
  assert.deepEqual(sealed.map((snapshot) => snapshot.turnSeq), [2]);
  assert.equal(sealed[0].turnIndex, 0);
});

test("撤回還原完整狀態：phase、位置、GPU、骰子、種子索引與牌堆一致", () => {
  const s0 = newGame();
  const s1 = rollDice(s0, config);
  const s2 = movePlayer(s1, config);
  const s3 = triggerTile(s2, { board, questions, cards, config });
  const stack = [snapshotOf(s0), snapshotOf(s1), snapshotOf(s2)];
  const { state: restored, rest } = popSnapshot(stack);
  assert.equal(restored.phase, s2.phase);
  assert.equal(restored.dice, s1.dice);
  assert.deepEqual(restored.players, s2.players);
  assert.equal(restored.rngIndex, s2.rngIndex);
  assert.deepEqual(restored.deckState, s2.deckState);
  assert.equal(restored.bank, s2.bank);
  assert.equal(gpuCensus(restored).total, config.gpuTotal);
  assert.equal(rest.length, 2);
  assert.notEqual(restored.phase, s3.phase);
});

test("撤回後重擲／重抽由快照種子重現相同結果", () => {
  const s0 = newGame();
  const rolled = rollDice(s0, config);
  const stack = [snapshotOf(s0)];
  const { state: restored } = popSnapshot(stack);
  const again = rollDice(restored, config);
  assert.equal(again.dice, rolled.dice);
  assert.equal(again.rngIndex, rolled.rngIndex);

  // 把代表物起點對齊題目格，讓重抽固定走題目路徑；本測試只驗證種子重現。
  const quizTile = board.tiles.find((tile) => tile.type === "quiz")!.index;
  rolled.players[rolled.turnIndex].position = (quizTile - rolled.dice + board.tiles.length) % board.tiles.length;
  const atTrigger = movePlayer(rolled, config);
  const asked = triggerTile(atTrigger, { board, questions, cards, config });
  assert.equal(asked.phase, PHASE.QUIZ);
  const { state: beforeTrigger } = popSnapshot([snapshotOf(atTrigger)]);
  const replayed = triggerTile(beforeTrigger, { board, questions, cards, config });
  assert.equal(replayed.pending.question.id, asked.pending.question.id);
  assert.equal(replayed.rngIndex, asked.rngIndex);
});

test("撤回後重抽卡牌由快照種子重現同一張", () => {
  const atChance = rollTo(newGame(), 5);
  const drawn = triggerTile(atChance, { board, questions, cards, config });
  assert.equal(drawn.phase, PHASE.CARD);
  const { state: beforeTrigger } = popSnapshot([snapshotOf(atChance)]);
  const replayed = triggerTile(beforeTrigger, { board, questions, cards, config });
  assert.equal(replayed.pending.card.id, drawn.pending.card.id);
  assert.equal(replayed.rngIndex, drawn.rngIndex);
  assert.deepEqual(replayed.deckState, drawn.deckState);
});

test("破產結束可撤回最後一步，回到結算前並保持總量 30", () => {
  let s = newGame();
  s = rollTo(s, 1);
  s = triggerTile(s, { board, questions, cards, config });
  s = setGpu(s, 0, 1);
  const beforeAnswer = snapshotOf(s);
  const done = resolveQuiz(s, { given: "一定不對的答案", config });
  assert.equal(done.phase, PHASE.OVER);
  const { state: restored } = popSnapshot([beforeAnswer]);
  assert.equal(restored.phase, PHASE.QUIZ);
  assert.equal(restored.players[0].gpu, 1);
  assert.deepEqual(restored.winnerIds, []);
  assert.equal(gpuCensus(restored).total, config.gpuTotal);
});

test("撤回可用範圍：特效中禁用不顯示原因；空堆疊、失效回合顯示原因", () => {
  const s = newGame();
  const empty = undoStatus([], s, false);
  assert.equal(empty.canUndo, false);
  assert.match(empty.reason, /沒有可撤回/);

  const animating = undoStatus([snapshotOf(s)], s, true);
  assert.equal(animating.canUndo, false);
  assert.equal(animating.reason, "");

  const stale = undoStatus([snapshotOf({ ...s, turnSeq: 0 })], { ...s, turnSeq: 3 }, false);
  assert.equal(stale.canUndo, false);
  assert.match(stale.reason, /失效/);

  const ready = undoStatus([snapshotOf(s)], s, false);
  assert.equal(ready.canUndo, true);
  assert.equal(ready.reason, "");

  // 剛結算完（目前狀態已換到下一回合）仍可撤回上一個回合的最後一步。
  const afterSettle = undoStatus([snapshotOf(s)], { ...s, turnSeq: s.turnSeq + 1 }, false);
  assert.equal(afterSettle.canUndo, true);
});
