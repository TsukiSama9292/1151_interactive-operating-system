// Vitest：遊戲核心狀態機（工單 02：20 格 GPU 版）
import { test } from "vitest";
import assert from "node:assert/strict";
import {
  PHASE, createGame, canRoll, rollDice, movePlayer, triggerTile,
  resolveQuiz, resolveCard, rankPlayers, attachBoard, passSkippedTurn, gpuCensus, gameOverReason,
} from "../lib/core";
import { config, board, questions, cards } from "../lib/data";

const newGame = (names = ["A", "B"], seed = 42) =>
  attachBoard(createGame({ players: names, config, board, cards, seed }), board);

function rollTo(state: any, targetTile: any) {
  const s = structuredClone(state);
  s.players[s.turnIndex].position = targetTile;
  s.phase = PHASE.TRIGGER;
  return s;
}

// 直接設定玩家 GPU 時同步調整銀行，讓測試夾具維持「玩家總和＋銀行＝總量」。
function setGpu(state: any, index: number, gpu: number) {
  state.bank -= gpu - state.players[index].gpu;
  state.players[index].gpu = gpu;
  return state;
}

// 依選擇題取得作答字串：正解選項 id。
function answerOf(state: any) {
  return state.pending.question.correctOptionId;
}
function wrongAnswerOf(state: any) {
  const q = state.pending.question;
  return q.options.find((o: any) => o.id !== q.correctOptionId).id;
}


// 改寫 pending 卡的固定效果，讓測試不依賴正式卡池抽到的內容。
function withFixedEffect(cardObj: any, gpu: number) {
  return { ...cardObj, effect: { gpu } };
}

test("建局：小額 GPU、人數邊界、無舊欄位", () => {
  const s = newGame(["甲", "乙", "丙"]);
  assert.equal(s.phase, PHASE.WAIT_ROLL);
  assert.equal(s.players.length, 3);
  assert.equal(s.players[0].gpu, 3);
  assert.equal(s.players[0].position, 0);
  assert.equal(s.players[0].skipTurns, 0);
  assert.equal(s.players[0].stations, undefined);
  assert.equal(s.players[0].lastQuizCorrect, undefined);
  assert.equal(s.hintUsed, undefined);
  assert.ok(canRoll(s));
  assert.throws(() => createGame({ players: ["A"], config, board, cards }), /players/);
  assert.throws(() => createGame({ players: ["A", "B", "C", "D", "E"], config, board, cards }), /players/);
});

test("非法轉移：非 WAIT_ROLL 不可擲骰；非 MOVING 不可移動", () => {
  const s = newGame();
  assert.throws(() => rollDice({ ...s, phase: PHASE.QUIZ }, config), /illegal transition/);
  assert.throws(() => movePlayer(s, config), /illegal transition/);
  assert.throws(() => passSkippedTurn(s), /illegal transition/);
});

test("擲骰→移動：骰值 1..6，位置環繞取模", () => {
  const s = newGame();
  const rolled = rollDice(s, config);
  assert.ok(rolled.dice >= 1 && rolled.dice <= config.diceSides);
  assert.equal(rolled.phase, PHASE.MOVING);
  const moved = movePlayer(rolled, config);
  assert.equal(moved.players[0].position, rolled.dice % board.tiles.length);
  assert.equal(moved.phase, PHASE.TRIGGER);
});

test("經過 GO 不給 GPU（環繞與停留皆無）", () => {
  const s = newGame();
  const start = structuredClone(s);
  start.players[0].position = 18;
  start.dice = 4; // 18+4=22 ≥ 20 → 繞過 GO 到 2
  start.phase = PHASE.MOVING;
  const moved = movePlayer(start, config);
  assert.equal(moved.players[0].position, 2);
  assert.equal(moved.players[0].gpu, 3);
});

test("題目難度獎懲：基礎 +1、進階 +2、挑戰 +3、答錯 -1 並記錄 attempts", () => {
  const expectations: [number, number][] = [[1, 1], [3, 2], [9, 3]]; // [tile index, level]
  for (const [tileIndex, level] of expectations) {
    let s = newGame();
    s = rollTo(s, tileIndex);
    s = triggerTile(s, { board, questions, cards, config });
    assert.equal(s.phase, PHASE.QUIZ);
    assert.equal(s.pending.question.level, level);
    const right = resolveQuiz(s, { given: answerOf(s), config });
    assert.equal(right.players[0].gpu, 3 + (config as any).questionReward[String(level)]);
    assert.equal(right.players[0].stats.correct, 1);
    assert.equal(right.players[0].stats.attempts.length, 1);
    assert.equal(right.players[0].stats.attempts[0].correct, true);
    const wrongInit = newGame();
    let w = rollTo(wrongInit, tileIndex);
    w = triggerTile(w, { board, questions, cards, config });
    const wrongGiven = wrongAnswerOf(w);
    const wrong = resolveQuiz(w, { given: wrongGiven, config });
    assert.equal(wrong.players[0].gpu, 3 - 1);
    assert.equal(wrong.players[0].stats.wrong, 1);
    assert.ok(wrong.players[0].stats.wrongIds.includes(w.pending.question.id));
    assert.equal(wrong.players[0].stats.attempts[0].given, wrongGiven);
  }
});

test("直接看答案：顯示正解與解析、不給分不扣分、不記答錯，回合繼續", () => {
  let s = newGame();
  s = rollTo(s, 1);
  s = triggerTile(s, { board, questions, cards, config });
  assert.equal(s.phase, PHASE.QUIZ);
  const q = s.pending.question;
  const revealed = resolveQuiz(s, { correct: false, given: "", config, revealed: true });
  assert.equal(revealed.phase, PHASE.WAIT_ROLL);
  assert.equal(revealed.players[0].gpu, 3);
  assert.equal(revealed.players[0].stats.correct, 0);
  assert.equal(revealed.players[0].stats.wrong, 0);
  assert.equal(revealed.players[0].stats.wrongIds.length, 0);
  assert.equal(revealed.players[0].stats.attempts.length, 1);
  assert.equal(revealed.players[0].stats.attempts[0].revealed, true);
  const answerText = `${q.correctOptionId}．${q.options.find((o: any) => o.id === q.correctOptionId).label}`;
  assert.ok(revealed.banner.includes(answerText));
  assert.match(revealed.banner, /不計分/);
  assert.match(revealed.banner, new RegExp(q.explanation.slice(0, 6)));
  assert.match(revealed.log.at(-2) ?? revealed.log.at(-1), /直接看答案/);
  // 銀行制不變式：共同判定沒有動到任何 GPU。
  assert.equal(gpuCensus(revealed).total, config.gpuTotal);
});

test("答錯致 GPU 歸零立即破產結束（下限 0）", () => {
  let s = newGame();
  s = structuredClone(s);
  s = setGpu(s, 0, 1);
  s = rollTo(s, 1);
  s = triggerTile(s, { board, questions, cards, config });
  assert.equal(s.phase, PHASE.QUIZ);
  const done = resolveQuiz(s, { given: wrongAnswerOf(s), config });
  assert.equal(done.phase, PHASE.OVER);
  assert.equal(done.players[0].gpu, 0);
  assert.ok(done.winnerIds.includes("p2"));
});

test("抽題：同 level 不重複、難度相符、抽完才重置該 level", () => {
  let s = newGame();
  s = rollTo(s, 1); // level 1
  s = triggerTile(s, { board, questions, cards, config });
  const first = s.pending.question.id;
  assert.equal(s.pending.question.level, 1);
  s = resolveQuiz(s, { given: answerOf(s), config });
  // 換到 level 2 格：只抽 level 2
  s = rollTo(s, 3);
  s = triggerTile(s, { board, questions, cards, config });
  assert.equal(s.phase, PHASE.QUIZ);
  assert.equal(s.pending.question.level, 2);
  assert.notEqual(s.pending.question.id, first);
  s = resolveQuiz(s, { given: answerOf(s), config });
  // 用盡 level 1：塞滿該 level 的 usedQuestions 後仍可抽（重置），且不會抽到 level 2/3
  for (const q of (questions as any).questions.filter((x: any) => x.level === 1)) {
    if (!s.usedQuestions.includes(q.id)) s.usedQuestions.push(q.id);
  }
  const level2Used = s.usedQuestions.filter((id: string) =>
    (questions as any).questions.find((q: any) => q.id === id)?.level === 2);
  const s2 = rollTo(structuredClone(s), 6); // level 1
  const t = triggerTile(s2, { board, questions, cards, config });
  assert.equal(t.phase, PHASE.QUIZ);
  assert.equal(t.pending.question.level, 1);
  // 重置後 level 2 的已用紀錄仍在
  for (const id of level2Used) assert.ok(t.usedQuestions.includes(id));
});

test("核心以同一個判定函式判正解、記錄選項 id，不信任 UI 傳來的 correct", () => {
  const choice = (questions as any).questions.find((q: any) => q.level === 1);
  assert.ok(choice, "題庫應有選擇題");
  const atQuiz = (state: any) => ({
    ...structuredClone(state),
    phase: PHASE.QUIZ,
    pending: { kind: "quiz", question: choice },
  });
  const s = atQuiz(newGame());

  const right = resolveQuiz(s, { given: choice.correctOptionId, config });
  assert.equal(right.players[0].stats.correct, 1);
  assert.equal(right.players[0].stats.attempts[0].optionId, choice.correctOptionId);
  assert.equal(right.players[0].gpu, 3 + (config as any).questionReward[String(choice.level)]);

  const wrongId = choice.options.find((o: any) => o.id !== choice.correctOptionId).id;
  const wrong = resolveQuiz(s, { given: wrongId, config });
  assert.equal(wrong.players[0].stats.wrong, 1);
  assert.equal(wrong.players[0].stats.attempts[0].optionId, wrongId);
  assert.match(wrong.banner, new RegExp(choice.explanation.slice(0, 8)));

  // UI 若誤報 correct: true，核心仍以 given 重新判定，避免兩套答案邏輯。
  const lying = resolveQuiz(s, { correct: true, given: wrongId, config });
  assert.equal(lying.players[0].stats.wrong, 1);
  assert.equal(lying.players[0].stats.correct, 0);
});

test("事件格：+2/+2/+3 入帳，-2 扣款，暫停記 1 不疊加", () => {
  const cases: [number, number][] = [[2, 2], [7, 2], [17, 3], [11, -2]];
  for (const [tileIndex, delta] of cases) {
    let s = newGame();
    s = rollTo(s, tileIndex);
    s = triggerTile(s, { board, questions, cards, config });
    assert.equal(s.phase, PHASE.WAIT_ROLL, `事件格 ${tileIndex} 應直接結算`);
    assert.equal(s.players[0].gpu, Math.max(0, 3 + delta));
    assert.equal(s.turnIndex, 1);
  }
  let s = newGame();
  s = rollTo(s, 4); // 停機維護
  const after = triggerTile(s, { board, questions, cards, config });
  assert.equal(after.players[0].skipTurns, 1);
  assert.equal(after.turnIndex, 1); // B 的回合
  // B 回合結合後輪回 A：passSkippedTurn 消化
  const passed = passSkippedTurn({ ...structuredClone(after), turnIndex: 0, phase: PHASE.WAIT_ROLL });
  assert.equal(passed.players[0].skipTurns, 0);
  assert.equal(passed.turnIndex, 1);
});

test("事件格 -2 致歸零立即結束", () => {
  let s = newGame();
  s = structuredClone(s);
  s = setGpu(s, 0, 2);
  s = rollTo(s, 11);
  const done = triggerTile(s, { board, questions, cards, config });
  assert.equal(done.phase, PHASE.OVER);
  assert.equal(done.players[0].gpu, 0);
  assert.ok(done.winnerIds.includes("p2"));
});

test("監獄：違規訓練移到 10 號格並暫停；平常停留無事", () => {
  let s = newGame();
  s = rollTo(s, 14);
  const jailed = triggerTile(s, { board, questions, cards, config });
  assert.equal(jailed.players[0].position, 10);
  assert.equal(jailed.players[0].skipTurns, 1);
  assert.equal(jailed.turnIndex, 1);
  // 平常落在監獄格只結算換手
  let s2 = newGame();
  s2 = rollTo(s2, 10);
  const visited = triggerTile(s2, { board, questions, cards, config });
  assert.equal(visited.players[0].position, 10);
  assert.equal(visited.players[0].skipTurns, 0);
  assert.equal(visited.players[0].gpu, 3);
  assert.equal(visited.turnIndex, 1);
});

test("機會/命運抽卡：套用固定 GPU 效果後直接換手，沒有選項與風險欄位", () => {
  const resolveWith = (tileIndex: number, gpu: number) => {
    let s = newGame();
    s = rollTo(s, tileIndex);
    s = triggerTile(s, { board, questions, cards, config });
    assert.equal(s.phase, PHASE.CARD);
    const via = structuredClone(s);
    via.pending = {
      ...via.pending,
      card: withFixedEffect(via.pending.card, gpu),
    };
    return resolveCard(via, { config });
  };

  const gain = resolveWith(5, 2);
  assert.equal(gain.players[0].gpu, 5);
  assert.equal(gain.players[0].position, 5);
  assert.equal(gain.sharedRisk, undefined);
  assert.equal(gain.players[0].stats.choices, undefined);
  assert.equal(gain.turnIndex, 1);
  assert.equal(gain.pending, null);

  const loss = resolveWith(15, -1);
  assert.equal(loss.players[0].gpu, 2);
  assert.equal(loss.players[0].position, 15);
  assert.equal(loss.turnIndex, 1);
  assert.equal(loss.pending, null);
});

test("卡牌 -3 致歸零立即結束", () => {
  let s = newGame();
  s = rollTo(s, 15);
  s = triggerTile(s, { board, questions, cards, config });
  s.pending = {
    ...s.pending,
    card: withFixedEffect(s.pending.card, -3),
  };
  const done = resolveCard(s, { config });
  assert.equal(done.phase, PHASE.OVER);
  assert.equal(done.players[0].gpu, 0);
  assert.ok(done.winnerIds.includes("p2"));
});

test("勝負排名：GPU → 答對數 → 同分並列", () => {
  const s = newGame();
  const st = structuredClone(s);
  setGpu(st, 0, 5); st.players[0].stats.correct = 9;
  setGpu(st, 1, 5); st.players[1].stats.correct = 3;
  const rank = rankPlayers(st);
  assert.deepEqual(rank[0].ids, ["p1"]);
  const tie = structuredClone(st);
  tie.players[1].stats.correct = 9;
  const rank2 = rankPlayers(tie);
  assert.equal(rank2.length, 1);
  assert.deepEqual([...rank2[0].ids].sort(), ["p1", "p2"]);
  // GPU 較高者優先於答對數
  const gpuWins = structuredClone(st);
  setGpu(gpuWins, 1, 6);
  assert.deepEqual(rankPlayers(gpuWins)[0].ids, ["p2"]);
});

test("同 seed 可重現：骰子、抽題、抽牌序列一致", () => {
  const play = (seed: number) => {
    let s = newGame(["A", "B"], seed);
    for (let i = 0; i < 12 && s.phase !== PHASE.OVER; i++) {
      if (s.players[s.turnIndex].skipTurns > 0) { s = passSkippedTurn(s); continue; }
      s = triggerTile(movePlayer(rollDice(s, config), config), { board, questions, cards, config });
      if (s.phase === PHASE.QUIZ) s = resolveQuiz(s, { given: answerOf(s), config });
      else if (s.phase === PHASE.CARD) s = resolveCard(s, { config });
    }
    return s;
  };
  const a = play(7), b = play(7);
  assert.deepEqual(a.players.map((p: any) => [p.position, p.gpu, p.stats.correct]), b.players.map((p: any) => [p.position, p.gpu, p.stats.correct]));
  assert.deepEqual(a.usedQuestions, b.usedQuestions);
  assert.deepEqual(a.deckState, b.deckState);
});

test("牌堆抽完才洗回：兩副各自一輪不重複，抽完下一張來自新洗牌", () => {
  const drawCycle = (tileIndex: number, deck: "chance" | "fate") => {
    let s = newGame();
    const expected = (cards as any).cards.filter((c: any) => c.deck === deck).map((c: any) => c.id);
    const drawn: string[] = [];
    for (let i = 0; i < expected.length; i++) {
      const t = rollTo(structuredClone(s), tileIndex);
      s = triggerTile(t, { board, questions, cards, config });
      assert.equal(s.phase, PHASE.CARD);
      drawn.push(s.pending.card.id);
      // 此測試只驗牌堆；固定零效果避免中途破產。
      s.pending.card = withFixedEffect(structuredClone(s.pending.card), 0);
      s = resolveCard(s, { config });
      assert.notEqual(s.phase, PHASE.OVER);
      s.turnIndex = 0; // 測試重置回合方便連抽
    }
    assert.equal(new Set(drawn).size, expected.length, `${deck} 一輪應不重複`);
    assert.deepEqual(new Set(drawn), new Set(expected), `${deck} 一輪應抽齊整副`);
    assert.equal(s.deckState[deck].length, 0, `${deck} 抽完應為空待洗`);
    // 下一張觸發洗回，新牌堆以完整牌組重建後抽出一張。
    const t = rollTo(structuredClone(s), tileIndex);
    s = triggerTile(t, { board, questions, cards, config });
    assert.equal(s.phase, PHASE.CARD);
    assert.equal(s.deckState[deck].length, expected.length - 1);
  };
  drawCycle(5, "chance");
  drawCycle(15, "fate");
});

test("暫停不疊加：已有 skipTurns 時再觸發停機維護仍為 1", () => {
  let s = newGame();
  s = structuredClone(s);
  s.players[0].skipTurns = 1;
  s = rollTo(s, 4);
  const after = triggerTile(s, { board, questions, cards, config });
  assert.equal(after.players[0].skipTurns, 1);
});

test("入監暫停值來自資料：事件 effect.skipTurns 為 1 時跳過一回合", () => {
  let s = newGame();
  s = rollTo(s, 14);
  const jailed = triggerTile(s, { board, questions, cards, config });
  assert.equal(jailed.players[0].position, 10);
  assert.equal(jailed.players[0].skipTurns, 1);
});

test("GPU overshoot 夾零：GPU 1 遇卡牌 -3 仍歸零結束", () => {
  let s = newGame();
  s = structuredClone(s);
  s = setGpu(s, 0, 1);
  s = rollTo(s, 15);
  s = triggerTile(s, { board, questions, cards, config });
  assert.equal(s.phase, PHASE.CARD);
  s.pending = {
    ...s.pending,
    card: withFixedEffect(s.pending.card, -3),
  };
  const done = resolveCard(s, { config });
  assert.equal(done.phase, PHASE.OVER);
  assert.equal(done.players[0].gpu, 0);
});

test("扣至歸零立即結束，且不寫入已退場的選項／風險統計欄位", () => {
  let s = newGame();
  s = structuredClone(s);
  s = setGpu(s, 0, 1);
  s = rollTo(s, 5);
  s = triggerTile(s, { board, questions, cards, config });
  s.pending = {
    ...s.pending,
    card: withFixedEffect(s.pending.card, -1),
  };
  const done = resolveCard(s, { config });
  assert.equal(done.phase, PHASE.OVER);
  assert.equal(done.players[0].gpu, 0);
  assert.match(done.banner ?? "", /−1 GPU/);
  assert.match(done.banner ?? "", /破產，遊戲結束/);
  assert.equal(done.sharedRisk, undefined);
  assert.equal(done.players[0].stats.choices, undefined);
  assert.equal(done.players[0].stats.crises, undefined);
});

test("卡牌非法狀態：非 CARD 不可套用、效果非整數或超出 config 值域丟例外", () => {
  const s0 = newGame();
  assert.throws(() => resolveCard(s0, { config }), /illegal transition/);
  let s = rollTo(newGame(), 5);
  s = triggerTile(s, { board, questions, cards, config });
  const badType = structuredClone(s);
  badType.pending.card = withFixedEffect(s.pending.card, 1.5);
  assert.throws(() => resolveCard(badType, { config }), /invalid card effect gpu/);
  const outOfRange = structuredClone(s);
  outOfRange.pending.card = withFixedEffect(s.pending.card, 99);
  assert.throws(() => resolveCard(outOfRange, { config }), /out of range/);
});

test("答題寫入 attempts.correct 與 given、topics 同步", () => {
  let s = newGame();
  s = rollTo(s, 1);
  s = triggerTile(s, { board, questions, cards, config });
  const q = s.pending.question;
  const wrongGiven = wrongAnswerOf(s);
  const wrong = resolveQuiz(s, { given: wrongGiven, config });
  assert.equal(wrong.players[0].stats.attempts[0].correct, false);
  assert.equal(wrong.players[0].stats.attempts[0].given, wrongGiven);
  assert.equal(wrong.players[0].stats.attempts[0].optionId, wrongGiven);
  assert.equal(wrong.players[0].stats.attempts[0].questionId, q.id);
  let s2 = newGame();
  s2 = rollTo(s2, 3);
  s2 = triggerTile(s2, { board, questions, cards, config });
  const q2 = s2.pending.question;
  const right = resolveQuiz(s2, { given: q2.correctOptionId, config });
  assert.equal(right.players[0].stats.topics[q2.topic] ?? 0, 1);
  assert.equal(right.players[0].stats.attempts[0].correct, true);
});

test("4 人開局與起始玩家由 seed 決定", () => {
  const s = newGame(["A", "B", "C", "D"], 42);
  assert.equal(s.players.length, 4);
  assert.equal(s.turnIndex, 42 % 4);
  const s2 = newGame(["A", "B"], 5);
  assert.equal(s2.turnIndex, 1);
});

test("恰落 GO 格（index 0）只結算不加 GPU", () => {
  let s = newGame();
  s = rollTo(s, 0);
  const done = triggerTile(s, { board, questions, cards, config });
  assert.equal(done.players[0].gpu, 3);
  assert.equal(done.phase, PHASE.WAIT_ROLL);
  assert.equal(done.turnIndex, 1);
});

test("settle 在 WAIT_ROLL 丟例外；未知 tile type 丟例外", async () => {
  const { settle } = await import("../lib/core");
  const s = newGame();
  assert.throws(() => settle({ ...s, phase: PHASE.WAIT_ROLL }, config), /illegal transition/);
  const bad = structuredClone(s);
  bad.phase = PHASE.TRIGGER;
  bad.players[bad.turnIndex].position = 0;
  const badBoard = { ...board, tiles: (board as any).tiles.map((t: any) => t.index === 0 ? { ...t, type: "mystery" } : t) };
  assert.throws(() => triggerTile(bad, { board: badBoard, questions, cards, config }), /unknown tile type/);
});

test("passSkippedTurn 在非 WAIT_ROLL 丟例外", () => {
  let s = newGame();
  s = structuredClone(s);
  s.players[s.turnIndex].skipTurns = 1;
  s.phase = PHASE.MOVING;
  assert.throws(() => passSkippedTurn(s), /illegal transition/);
});

test("turnSeq 單調遞增：換手與略過回合都加一，turnIndex 會重複", () => {
  let s = newGame();
  assert.equal(s.turnSeq, 0);
  s = rollTo(s, 0); // GO 直接結算並換手
  s = triggerTile(s, { board, questions, cards, config });
  assert.equal(s.turnIndex, 1);
  assert.equal(s.turnSeq, 1);

  s = structuredClone(s);
  s.players[1].skipTurns = 1;
  s = passSkippedTurn(s);
  assert.equal(s.turnIndex, 0);
  assert.equal(s.turnSeq, 2);
});

// ---------- 工單 02：GPU 銀行制 ----------

const gpuTotalOf = (s: any) => gpuCensus(s).total;

test("銀行制開局：全場總量 30、每人 3、銀行拿走剩下的", () => {
  const two = newGame(["甲", "乙"]);
  assert.equal(two.bank, config.gpuTotal - config.initialGPU * 2);
  assert.equal(gpuTotalOf(two), config.gpuTotal);

  const four = newGame(["甲", "乙", "丙", "丁"]);
  assert.equal(four.bank, config.gpuTotal - config.initialGPU * 4);
  assert.equal(gpuTotalOf(four), config.gpuTotal);
});

test("答對由銀行撥付：玩家實得獎勵、銀行同額減少、總和不變", () => {
  let s = newGame();
  s = rollTo(s, 1); // 基礎題 +1
  s = triggerTile(s, { board, questions, cards, config });
  assert.equal(s.phase, PHASE.QUIZ);
  const bankBefore = s.bank;
  const reward = config.questionReward["1"];
  const done = resolveQuiz(s, { given: answerOf(s), config });
  assert.equal(done.players[0].gpu, config.initialGPU + reward);
  assert.equal(done.bank, bankBefore - reward);
  assert.equal(gpuTotalOf(done), config.gpuTotal);
  assert.match(done.banner ?? "", new RegExp(`\\+${reward} GPU`));
  assert.ok(done.log.some((line: string) => line.includes(`＋${reward} GPU`)), "紀錄顯示實得獎勵");
});

test("銀行不足時只撥剩餘量，紀錄與橫幅顯示實得", () => {
  for (const [pool, expected] of [[1, 1], [0, 0]] as const) {
    let s = newGame();
    s = rollTo(s, 9); // 挑戰題 +3
    s = triggerTile(s, { board, questions, cards, config });
    s = structuredClone(s);
    s = setGpu(s, 0, config.gpuTotal - pool - s.players[1].gpu);
    const before = s.players[0].gpu;
    const done = resolveQuiz(s, { given: answerOf(s), config });
    assert.equal(done.players[0].gpu, before + expected, `銀行 ${pool} 時實得`);
    assert.equal(done.bank, 0);
    assert.equal(gpuTotalOf(done), config.gpuTotal);
    assert.ok(done.log.some((line: string) => line.includes("銀行 GPU 已發完")), "紀錄應標示銀行發完");
    assert.match(done.banner ?? "", new RegExp(`\\+${expected} GPU`));
    assert.doesNotMatch(done.banner ?? "", /\+3 GPU/);
  }
});

test("答錯繳回銀行：玩家扣款、銀行同額增加", () => {
  let s = newGame();
  s = rollTo(s, 1);
  s = triggerTile(s, { board, questions, cards, config });
  const bankBefore = s.bank;
  const done = resolveQuiz(s, { given: wrongAnswerOf(s), config });
  assert.equal(done.players[0].gpu, config.initialGPU - config.wrongPenalty);
  assert.equal(done.bank, bankBefore + config.wrongPenalty);
  assert.equal(gpuTotalOf(done), config.gpuTotal);
});

test("破產時剩餘 GPU 全數繳回銀行", () => {
  let s = newGame();
  s = rollTo(s, 1);
  s = triggerTile(s, { board, questions, cards, config });
  s = structuredClone(s);
  s = setGpu(s, 0, 1);
  const bankBefore = s.bank;
  const done = resolveQuiz(s, { given: wrongAnswerOf(s), config });
  assert.equal(done.phase, PHASE.OVER);
  assert.equal(done.players[0].gpu, 0);
  assert.equal(done.bank, bankBefore + 1);
  assert.equal(gpuTotalOf(done), config.gpuTotal);
});

test("事件格正向由銀行撥付、負向繳回；池空時截斷", () => {
  let gain = newGame();
  gain = rollTo(gain, 2); // 算力補給 +2
  const bankBefore = gain.bank;
  const gained = triggerTile(gain, { board, questions, cards, config });
  assert.equal(gained.players[0].gpu, config.initialGPU + 2);
  assert.equal(gained.bank, bankBefore - 2);
  assert.equal(gpuTotalOf(gained), config.gpuTotal);

  let loss = newGame();
  loss = rollTo(loss, 11); // 資料外洩 -2
  const lossBank = loss.bank;
  const lost = triggerTile(loss, { board, questions, cards, config });
  assert.equal(lost.players[0].gpu, config.initialGPU - 2);
  assert.equal(lost.bank, lossBank + 2);
  assert.equal(gpuTotalOf(lost), config.gpuTotal);

  let trunc = newGame();
  trunc = rollTo(trunc, 2);
  trunc = structuredClone(trunc);
  trunc = setGpu(trunc, 0, config.gpuTotal - 1 - trunc.players[1].gpu);
  const before = trunc.players[0].gpu;
  const truncated = triggerTile(trunc, { board, questions, cards, config });
  assert.equal(truncated.players[0].gpu, before + 1);
  assert.equal(truncated.bank, 0);
  assert.ok(truncated.log.some((line: string) => line.includes("銀行 GPU 已發完")));
  assert.match(truncated.banner ?? "", /\+1 GPU/);
});

test("卡牌正向截斷與負向繳回都走銀行", () => {
  const resolveWith = (gpu: number, mutate?: (s: any) => void) => {
    let s = newGame();
    s = rollTo(s, 5);
    s = triggerTile(s, { board, questions, cards, config });
    assert.equal(s.phase, PHASE.CARD);
    s = structuredClone(s);
    s.pending = {
      ...s.pending,
      card: withFixedEffect(s.pending.card, gpu),
    };
    mutate?.(s);
    return resolveCard(s, { config });
  };

  const initialBank = config.gpuTotal - config.initialGPU * 2;
  const gain = resolveWith(2);
  assert.equal(gain.players[0].gpu, config.initialGPU + 2);
  assert.equal(gain.bank, initialBank - 2);
  assert.equal(gpuTotalOf(gain), config.gpuTotal);

  const loss = resolveWith(-2);
  assert.equal(loss.players[0].gpu, config.initialGPU - 2);
  assert.equal(loss.bank, initialBank + 2);
  assert.equal(gpuTotalOf(loss), config.gpuTotal);

  const trunc = resolveWith(2, (s) => {
    setGpu(s, 0, config.gpuTotal - 1 - s.players[1].gpu);
  });
  assert.equal(trunc.players[0].gpu, config.gpuTotal - 1 - trunc.players[1].gpu + 1);
  assert.equal(trunc.bank, 0);
  assert.ok(trunc.log.some((line: string) => line.includes("銀行 GPU 已發完")));
  assert.match(trunc.banner ?? "", /\+1 GPU/);
  assert.match(trunc.banner ?? "", /銀行 GPU 已發完/);
});

// ---------- 銀行沒有 GPU 可以發放 ----------

// 讓銀行只剩 pool，其餘 GPU 放在另一位玩家身上（目前玩家維持初始量）。
function drainBankTo(state: any, pool: number) {
  const s = structuredClone(state);
  return setGpu(s, 1, config.gpuTotal - pool - s.players[0].gpu);
}

test("銀行沒有 GPU 可以發放時立即結算（答題、事件、抽卡），GPU 最多者獲勝", () => {
  const start = (tile: number, pool: number) =>
    triggerTile(rollTo(drainBankTo(newGame(), pool), tile), { board, questions, cards, config });

  // 銀行剩 1、基礎題 +1：剛好發到 0 也要結算。
  const quiz = start(1, 1);
  const byQuiz = resolveQuiz(quiz, { given: answerOf(quiz), config });
  // 事件格 +2，銀行只剩 1：先撥剩餘再結束。
  const byEvent = start(2, 1);
  const cardState = structuredClone(start(5, 2));
  cardState.pending.card = withFixedEffect(cardState.pending.card, 2);
  const byCard = resolveCard(cardState, { config });

  for (const done of [byQuiz, byEvent, byCard]) {
    assert.equal(done.bank, 0);
    assert.equal(done.phase, PHASE.OVER);
    assert.equal(done.pending, null);
    assert.deepEqual(done.winnerIds, ["p2"]);
    assert.equal(done.turnIndex, 0, "結束時不換手");
    assert.match(done.banner, /\+\d GPU/, "橫幅保留本次效果");
    assert.match(done.banner, /銀行沒有 GPU 可以發放了，遊戲結束/);
    assert.equal(gpuTotalOf(done), config.gpuTotal);
    assert.match(gameOverReason(done), /銀行/);
  }
});

test("銀行還有 GPU 時，遊戲照常換手", () => {
  const left = triggerTile(rollTo(drainBankTo(newGame(), 3), 2), { board, questions, cards, config });
  assert.equal(left.bank, 1);
  assert.equal(left.phase, PHASE.WAIT_ROLL);
  assert.equal(left.turnIndex, 1);

  const quiz = triggerTile(rollTo(drainBankTo(newGame(), 1), 1), { board, questions, cards, config });
  const paid = resolveQuiz(quiz, { given: wrongAnswerOf(quiz), config });
  assert.equal(paid.bank, 1 + config.wrongPenalty);
  assert.equal(paid.phase, PHASE.WAIT_ROLL);
});

test("有人破產時，結束原因顯示破產", () => {
  const quiz = triggerTile(rollTo(setGpu(newGame(), 0, 1), 1), { board, questions, cards, config });
  const done = resolveQuiz(quiz, { given: wrongAnswerOf(quiz), config });
  assert.equal(done.phase, PHASE.OVER);
  assert.match(done.banner, /破產/);
  assert.match(gameOverReason(done), /A.*破產/);
});

test("總量不變式：連續操作後玩家總和＋銀行恆為 30、玩家不為負", () => {
  let s = newGame(["A", "B"], 7);
  for (let i = 0; i < 40 && s.phase !== PHASE.OVER; i++) {
    assert.equal(gpuTotalOf(s), config.gpuTotal, `第 ${i} 步前總量`);
    assert.ok(s.players.every((p: any) => p.gpu >= 0), `第 ${i} 步前玩家不為負`);
    if (s.players[s.turnIndex].skipTurns > 0) {
      s = passSkippedTurn(s);
      continue;
    }
    s = movePlayer(rollDice(s, config), config);
    s = triggerTile(s, { board, questions, cards, config });
    if (s.phase === PHASE.QUIZ) s = resolveQuiz(s, { given: i % 3 !== 0 ? answerOf(s) : wrongAnswerOf(s), config });
    else if (s.phase === PHASE.CARD) s = resolveCard(s, { config });
  }
  assert.equal(gpuTotalOf(s), config.gpuTotal, "結束時總量");
  assert.ok(s.players.every((p: any) => p.gpu >= 0), "結束時玩家不為負");
});
