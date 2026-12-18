// Vitest：觀看教學影片提示後的答題獎勵折半（四捨五入）、罰則不變與 pending 狀態驅動。
import { test } from "vitest";
import assert from "node:assert/strict";
import {
  PHASE, attachBoard, createGame, gpuCensus, hintedReward, quizReward, resolveQuiz,
} from "../lib/core";
import { config, board, questions, cards, crises } from "../lib/data";

function newGame() {
  return attachBoard(createGame({ players: ["甲", "乙"], config, board, cards, crises, seed: 42 }), board);
}

const questionAt = (level: number) =>
  (questions as any).questions.find((q: any) => q.level === level);
const correctAnswer = (question: any) => question.correctOptionId;
const wrongAnswer = (question: any) =>
  question.options.find((option: any) => option.id !== question.correctOptionId).id;

function quizState(question: any, hintUsed?: boolean) {
  const s = newGame();
  s.phase = PHASE.QUIZ;
  s.pending = hintUsed === undefined
    ? { kind: "quiz", question }
    : { kind: "quiz", question, hintUsed };
  return s;
}

test("hintedReward：折半後四捨五入（1→1、2→1、3→2、4→2、5→3）", () => {
  assert.equal(hintedReward(1), 1);
  assert.equal(hintedReward(2), 1);
  assert.equal(hintedReward(3), 2);
  assert.equal(hintedReward(4), 2);
  assert.equal(hintedReward(5), 3);
  assert.equal(hintedReward(6), 3);
});

test("quizReward：先套加碼倍率再折半，未使用提示維持全額", () => {
  const expected: Record<number, { full: number; hinted: number }> = {
    1: { full: 1, hinted: 1 },
    2: { full: 2, hinted: 1 },
    3: { full: 3, hinted: 2 },
  };
  for (const level of [1, 2, 3]) {
    const q = questionAt(level);
    assert.equal(quizReward(q, config), expected[level].full);
    assert.equal(quizReward(q, config, { hinted: true }), expected[level].hinted);
    assert.equal(quizReward(q, config, { wager: true }), expected[level].full * 2);
    assert.equal(
      quizReward(q, config, { hinted: true, wager: true }),
      hintedReward(expected[level].full * 2),
      `level ${level} 加碼後折半`,
    );
  }
  // 挑戰題加碼 6 GPU 折半為 3 GPU；穩健 3 GPU 折半為 2 GPU（四捨五入）。
  const l3 = questionAt(3);
  assert.equal(quizReward(l3, config, { hinted: true, wager: true }), 3);
  assert.equal(quizReward(l3, config, { hinted: true }), 2);
});

test("pending.hintUsed=true 答對：依折半獎勵撥付、銀行同步減少並在橫幅註記", () => {
  const q = questionAt(3); // 挑戰題全額 3，折半四捨五入為 2
  const next = resolveQuiz(quizState(q, true), {
    given: correctAnswer(q), config,
  });

  assert.equal(next.players[0].gpu, 3 + 2);
  assert.equal(next.bank, 24 - 2);
  assert.equal(next.players[0].stats.correct, 1);
  assert.match(next.banner, /答對 \+2 GPU（影片提示獎勵減半）/);
  assert.ok(next.log.some((line: string) => line.includes("＋2 GPU（影片提示獎勵減半）")));
  assert.equal(gpuCensus(next).total, (config as any).gpuTotal);
  assert.equal(next.pending, null);
});

test("提示後加碼答對：先套加碼倍率再折半（挑戰題 3×2=6→3）", () => {
  const q = questionAt(3);
  const next = resolveQuiz(quizState(q, true), {
    given: correctAnswer(q), wager: true, config,
  });

  assert.equal(next.players[0].gpu, 3 + 3);
  assert.deepEqual(next.players[0].stats.wagers, { double: 1, correct: 1, wrong: 0 });
  assert.match(next.banner, /加碼答對 \+3 GPU（影片提示獎勵減半）/);
  assert.equal(gpuCensus(next).total, (config as any).gpuTotal);
});

test("提示後答錯：罰則不變（穩健 −1、加碼 −2），不因提示減免", () => {
  const q = questionAt(3);
  const steady = resolveQuiz(quizState(q, true), { given: wrongAnswer(q), config });
  assert.equal(steady.players[0].gpu, 3 - (config as any).wrongPenalty);
  assert.doesNotMatch(steady.banner, /影片提示/);
  assert.ok(steady.log.every((line: string) => !line.includes("影片提示")));

  const doubled = resolveQuiz(quizState(q, true), {
    given: wrongAnswer(q), wager: true, config,
  });
  assert.equal(doubled.players[0].gpu, 3 - (config as any).wrongPenalty * 2);
  assert.deepEqual(doubled.players[0].stats.wagers, { double: 1, correct: 0, wrong: 1 });
  assert.doesNotMatch(doubled.banner, /影片提示/);
});

test("未使用或 hintUsed=false：維持全額獎勵，橫幅不出現提示註記", () => {
  const q = questionAt(3);
  for (const hintUsed of [undefined, false]) {
    const next = resolveQuiz(quizState(q, hintUsed), { given: correctAnswer(q), config });
    assert.equal(next.players[0].gpu, 3 + 3, `hintUsed=${String(hintUsed)}`);
    assert.doesNotMatch(next.banner, /影片提示/);
  }
});

test("直接看答案：即使已使用提示仍不計分、不扣分", () => {
  const q = questionAt(3);
  const next = resolveQuiz(quizState(q, true), {
    given: "", revealed: true, config,
  });

  assert.equal(next.players[0].gpu, 3);
  assert.equal(next.players[0].stats.correct, 0);
  assert.equal(next.players[0].stats.wrong, 0);
  assert.deepEqual(next.players[0].stats.wagers, { double: 0, correct: 0, wrong: 0 });
  assert.doesNotMatch(next.banner, /影片提示/);
});
