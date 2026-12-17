// Vitest：答題加碼 ×2、銀行截斷、破產與統計（工單 06）。
// 只測純核心：加碼是 resolveQuiz 的參數，不進存檔。
import { test } from "vitest";
import assert from "node:assert/strict";
import {
  PHASE, attachBoard, createGame, gpuCensus, resolveQuiz,
} from "../lib/core";
import { config, board, questions, cards, crises } from "../lib/data";

function newGame() {
  return attachBoard(createGame({ players: ["甲", "乙"], config, board, cards, crises, seed: 42 }), board);
}

// 直接指定玩家 GPU 時同步調整銀行，維持「玩家總和＋銀行＝總量」。
function setGpu(state: any, index: number, gpu: number) {
  state.bank -= gpu - state.players[index].gpu;
  state.players[index].gpu = gpu;
  return state;
}

const questionAt = (level: number) =>
  (questions as any).questions.find((q: any) => q.level === level);
const correctAnswer = (question: any) => question.correctOptionId;
const wrongAnswer = (question: any) =>
  question.options.find((option: any) => option.id !== question.correctOptionId).id;

function quizState(question: any) {
  const s = newGame();
  s.phase = PHASE.QUIZ;
  s.pending = { kind: "quiz", question };
  return s;
}

test("加碼答對：獎勵 ×2、銀行撥付，統計 double／correct 各 +1", () => {
  const q = questionAt(1);
  const s = quizState(q);
  const next = resolveQuiz(s, { given: correctAnswer(q), wager: true, config });

  assert.equal(next.players[0].gpu, 3 + (config as any).questionReward["1"] * 2);
  assert.equal(next.players[0].stats.correct, 1);
  assert.deepEqual(next.players[0].stats.wagers, { double: 1, correct: 1, wrong: 0 });
  assert.match(next.banner, /加碼答對/);
  assert.match(next.banner, /\+2 GPU/);
  assert.equal(gpuCensus(next).total, (config as any).gpuTotal);
});

test("加碼答錯：罰則 ×2，統計 double／wrong 各 +1", () => {
  const q = questionAt(1);
  const s = quizState(q);
  const next = resolveQuiz(s, { given: wrongAnswer(q), wager: true, config });

  assert.equal(next.players[0].gpu, 3 - (config as any).wrongPenalty * 2);
  assert.equal(next.players[0].stats.wrong, 1);
  assert.deepEqual(next.players[0].stats.wagers, { double: 1, correct: 0, wrong: 1 });
  assert.match(next.banner, /加碼答錯/);
  assert.match(next.banner, /−2 GPU/);
});

test("穩健作答不記加碼：double／correct／wrong 維持 0", () => {
  const q = questionAt(1);
  const next = resolveQuiz(quizState(q), { given: correctAnswer(q), wager: false, config });
  assert.deepEqual(next.players[0].stats.wagers, { double: 0, correct: 0, wrong: 0 });
  assert.equal(next.players[0].gpu, 4);
});

test("加碼答對遇銀行不足：只撥剩餘，總量不變", () => {
  const q = questionAt(3); // 基礎獎勵 3，加碼後 6
  const s = setGpu(quizState(q), 0, 3);
  // 把銀行壓到 1，其餘 GPU 都放在另一位玩家身上，維持總量 30。
  s.players[1].gpu += s.bank - 1;
  s.bank = 1;

  const next = resolveQuiz(s, { given: correctAnswer(q), wager: true, config });
  assert.equal(next.players[0].gpu, 4);
  assert.equal(next.bank, 0);
  assert.equal(next.players[1].gpu, 26);
  assert.equal(gpuCensus(next).total, (config as any).gpuTotal);
  assert.match(next.banner, /銀行 GPU 已發完/);
  assert.match(next.banner, /\+1 GPU/);
});

test("加碼答錯扣到 0：立即破產結束，不換手", () => {
  const q = questionAt(1);
  const s = setGpu(quizState(q), 0, 1); // 罰則 2，只扣到 0
  const next = resolveQuiz(s, { given: wrongAnswer(q), wager: true, config });

  assert.equal(next.phase, PHASE.OVER);
  assert.equal(next.players[0].gpu, 0);
  assert.deepEqual(next.winnerIds, ["p2"]);
  assert.deepEqual(next.players[0].stats.wagers, { double: 1, correct: 0, wrong: 1 });
  assert.match(next.banner, /破產/);
});

test("直接看答案：即使要求加碼也不計分、不記錄加碼", () => {
  const q = questionAt(1);
  const s = quizState(q);
  const next = resolveQuiz(s, { given: "", wager: true, revealed: true, config });

  assert.equal(next.players[0].gpu, 3);
  assert.equal(next.players[0].stats.correct, 0);
  assert.equal(next.players[0].stats.wrong, 0);
  assert.deepEqual(next.players[0].stats.wagers, { double: 0, correct: 0, wrong: 0 });
  assert.doesNotMatch(next.banner, /加碼/);
});

test("倍率取自 config，不硬編 2", () => {
  const q = questionAt(1);
  const triple = { ...(config as any), wagerMultiplier: 3 };
  const next = resolveQuiz(quizState(q), { given: correctAnswer(q), wager: true, config: triple });
  assert.equal(next.players[0].gpu, 3 + (config as any).questionReward["1"] * 3);
  assert.match(next.banner, /\+3 GPU/);
});

test("加碼倍率設定不合法時丟例外，避免靜默用錯數字", () => {
  const q = questionAt(1);
  const broken = { ...(config as any), wagerMultiplier: 0 };
  assert.throws(
    () => resolveQuiz(quizState(q), { given: correctAnswer(q), wager: true, config: broken }),
    /wagerMultiplier/
  );
});
