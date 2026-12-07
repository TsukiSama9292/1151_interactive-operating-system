// Vitest：遊戲核心狀態機（由 prototype/tests/core 移植）
import { test } from "vitest";
import assert from "node:assert/strict";
import {
  PHASE, createGame, canRoll, rollDice, movePlayer, triggerTile,
  resolveQuiz, resolveStation, resolveCard, rankPlayers, attachBoard,
} from "../lib/core";
import { config, board, questions, cards } from "../lib/data";

const newGame = (names = ["A", "B"], seed = 42) =>
  attachBoard(createGame({ players: names, config, board, cards, seed }), board);

function rollTo(state: any, targetTile: any) {
  // 直接把玩家放到目標格再觸發，繞過骰子（測試事件用）
  const s = structuredClone(state);
  s.players[s.turnIndex].position = targetTile;
  s.phase = PHASE.TRIGGER;
  return s;
}

test("建局：初始狀態與玩家", () => {
  const s = newGame(["甲", "乙", "丙"]);
  assert.equal(s.phase, PHASE.WAIT_ROLL);
  assert.equal(s.players.length, 3);
  assert.equal(s.players[0].gpu, config.initialGPU);
  assert.equal(s.players[0].position, 0);
  assert.ok(canRoll(s));
});

test("非法轉移：非 WAIT_ROLL 不可擲骰", () => {
  const s = newGame();
  assert.throws(() => rollDice({ ...s, phase: PHASE.QUIZ }, config), /illegal transition/);
  assert.throws(() => movePlayer(s, config), /illegal transition/);
});

test("擲骰→移動：骰值 1..6，位置前進", () => {
  const s = newGame();
  const rolled = rollDice(s, config);
  assert.ok(rolled.dice >= 1 && rolled.dice <= config.diceSides);
  assert.equal(rolled.phase, PHASE.MOVING);
  const moved = movePlayer(rolled, config);
  assert.equal(moved.players[0].position, rolled.dice % 24);
  assert.equal(moved.phase, PHASE.TRIGGER);
});

test("過起點加 GPU", () => {
  const s = newGame();
  const start = structuredClone(s);
  start.players[0].position = 22;
  start.dice = 6; // 22+6=28 ≥ 24 → 過起點
  start.phase = PHASE.MOVING;
  const moved = movePlayer(start, config);
  assert.equal(moved.players[0].position, 4);
  assert.equal(moved.players[0].gpu, config.initialGPU + config.passStartGPU);
});

test("填空格→答對得獎、答錯扣款", () => {
  let s = newGame();
  s = rollTo(s, 1); // quiz 格
  s = triggerTile(s, { board, questions, cards, config });
  assert.equal(s.phase, PHASE.QUIZ);
  const reward = config.questionReward[String(s.pending.question.level)];

  const right = resolveQuiz(s, { correct: true, config });
  assert.equal(right.players[0].gpu, config.initialGPU + reward);
  assert.equal(right.players[0].stats.correct, 1);

  const wrong = resolveQuiz(s, { correct: false, config });
  assert.equal(wrong.players[0].gpu, config.initialGPU - config.wrongPenalty);
  assert.equal(wrong.players[0].stats.wrong, 1);
});

test("同題不重複：連抽兩次題目 id 不同", () => {
  let s = newGame();
  s = rollTo(s, 1);
  s = triggerTile(s, { board, questions, cards, config });
  const first = s.pending.question.id;
  s = resolveQuiz(s, { correct: true, config });
  s = rollTo(s, 3);
  s = triggerTile(s, { board, questions, cards, config });
  assert.equal(s.phase, PHASE.QUIZ);
  assert.notEqual(s.pending.question.id, first);
  assert.ok(s.usedQuestions.includes(first));
});

test("算力站：購買扣款、過路費轉移", () => {
  let s = newGame();
  s = rollTo(s, 2); // station 格，無主
  s = triggerTile(s, { board, questions, cards, config });
  assert.equal(s.phase, PHASE.STATION);
  assert.equal(s.pending.canBuy, true);

  const bought = resolveStation(s, { action: "buy", config });
  assert.equal(bought.players[0].gpu, config.initialGPU - board.tiles[2]!.price!);
  assert.ok(bought.players[0].stations.includes(2));

  // 換 B 走到 A 的算力站
  let s2 = bought;
  s2 = structuredClone(s2);
  s2.turnIndex = 1;
  s2.phase = PHASE.TRIGGER;
  s2.players[1].position = 2;
  s2 = triggerTile(s2, { board, questions, cards, config });
  assert.equal(s2.pending.canPay, true);
  const paid = resolveStation(s2, { action: "pay", config });
  assert.equal(paid.players[1].gpu, config.initialGPU - board.tiles[2]!.toll!);
  assert.equal(paid.players[0].gpu, config.initialGPU - board.tiles[2]!.price! + board.tiles[2]!.toll!);
});

test("過路費不足不得放棄：pay 是唯一選項", () => {
  let s = newGame();
  s = rollTo(s, 2);
  s = triggerTile(s, { board, questions, cards, config });
  const bought = resolveStation(s, { action: "buy", config });

  const s2 = structuredClone(bought);
  s2.turnIndex = 1;
  s2.phase = PHASE.TRIGGER;
  s2.players[1].position = 2;
  s2.players[1].gpu = 10; // 不足以付 50
  const trig = triggerTile(s2, { board, questions, cards, config });
  assert.equal(trig.pending.canPay, true);
  assert.throws(() => resolveStation(trig, { action: "decline", config }), /cannot decline/);
  // 不足時 pay 是唯一選項：餘額轉負，由 settle() 變賣／破產，不再卡死對話框。
  const paid = resolveStation(trig, { action: "pay", config });
  assert.equal(paid.phase, PHASE.OVER);
  assert.ok(paid.winnerIds.includes("p1"));
});

test("破產→變賣→仍不足即結束並排名", () => {
  let s = newGame(["A", "B"]);
  s = structuredClone(s);
  s.players[0].stations = [2, 7];
  s.players[0].gpu = -1000; // 變賣兩站（200+250）仍不足
  s.phase = PHASE.QUIZ;
  const done = resolveQuiz({ ...s, pending: { question: questions.questions[0] } }, { correct: false, config });
  assert.equal(done.phase, PHASE.OVER);
  assert.ok(done.winnerIds.includes("p2"));
});

test("勝負排名：GPU → 算力站總值 → 答對數", () => {
  const s = newGame();
  const st = structuredClone(s);
  st.players[0].gpu = 800;
  st.players[0].stations = [22];       // 400
  st.players[0].stats.correct = 5;
  st.players[1].gpu = 800;
  st.players[1].stations = [2];        // 200
  const rank = rankPlayers(st);
  assert.deepEqual(rank[0].ids, ["p1"]);
  assert.equal(rank[0].gpu, 800);

  // 完全同分 → 合併並列
  const tie = structuredClone(st);
  tie.players[1].stations = [22];
  tie.players[1].stats.correct = 5;
  const rank2 = rankPlayers(tie);
  assert.equal(rank2.length, 1);
  assert.deepEqual(rank2[0].ids.sort(), ["p1", "p2"]);
});

test("充電站：休息一回合＋獎勵", () => {
  let s = newGame();
  s = rollTo(s, 12);
  s = triggerTile(s, { board, questions, cards, config });
  assert.equal(s.phase, PHASE.WAIT_ROLL);
  assert.equal(s.players[0].gpu, config.initialGPU + config.chargeBonusGPU);
  assert.equal(s.players[0].skipTurns, config.chargeRestTurns);
});

test("暫停效果：跳過該玩家回合", () => {
  let s = newGame(["A", "B", "C"]);
  s = structuredClone(s);
  s.players[0].skipTurns = 1;
  // A 結算後應輪到 B
  s.phase = PHASE.WAIT_ROLL;
  const after = resolveQuiz({ ...s, phase: PHASE.QUIZ, pending: { question: questions.questions[0] } }, { correct: true, config });
  assert.equal(after.turnIndex, 1);
});

test("抽卡：GPU 效果立即套用", () => {
  let s = newGame();
  s = rollTo(s, 4); // chance 格
  s = triggerTile(s, { board, questions, cards, config });
  assert.equal(s.phase, PHASE.CARD);
  const card = s.pending.card;
  const after = resolveCard(s, { config, board, questions, cards });
  if (card.effect.gpu) {
    assert.equal(after.players[0].gpu, config.initialGPU + card.effect.gpu);
  }
  assert.ok(after.log.some((l: any) => l.includes(card.title)));
  assert.ok([PHASE.WAIT_ROLL, PHASE.QUIZ, PHASE.TRIGGER].includes(after.phase));
});

test("同 seed 建局可重現（骰子序列一致）", () => {
  const a = newGame(["A", "B"], 7);
  const b = newGame(["A", "B"], 7);
  let sa = a, sb = b;
  for (let i = 0; i < 5; i++) {
    sa = movePlayer(rollDice(sa, config), config);
    sb = movePlayer(rollDice(sb, config), config);
    assert.equal(sa.dice, sb.dice);
    sa = triggerTile(sa, { board, questions, cards, config });
    sb = triggerTile(sb, { board, questions, cards, config });
    if (sa.phase === PHASE.QUIZ) { sa = resolveQuiz(sa, { correct: true, config }); sb = resolveQuiz(sb, { correct: true, config }); }
    if (sa.phase === PHASE.CARD) { sa = resolveCard(sa, { config, board, questions, cards }); sb = resolveCard(sb, { config, board, questions, cards }); }
    if (sa.phase === PHASE.STATION) { sa = resolveStation(sa, { action: "decline", config }); sb = resolveStation(sb, { action: "decline", config }); }
    if (sa.phase === PHASE.OVER) break;
  }
  assert.equal(sa.players[0].position, sb.players[0].position);
  assert.equal(sa.players[0].gpu, sb.players[0].gpu);
});

test("題庫用盡：不再重複出題，改為直接結算", () => {
  const exhausted = newGame();
  exhausted.usedQuestions = questions.questions.map((q: any) => q.id);
  const next = triggerTile(rollTo(exhausted, 1), { board, questions, cards, config });
  assert.equal(next.phase, PHASE.WAIT_ROLL);
  assert.ok(next.log.some((l: any) => l.includes("題庫已用盡")));
  assert.equal(next.usedQuestions.length, questions.questions.length);
});
