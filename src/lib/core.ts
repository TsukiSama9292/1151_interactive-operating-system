// 遊戲核心狀態機與結算 — 純邏輯，不碰 DOM／WebGL／攝影機。
// 所有函式回傳「新的 state」（structuredClone），不修改輸入。
// 遊戲數值一律由呼叫者從 data/*.json 傳入，本檔不硬編。
// 流程：WAIT_ROLL → MOVING → TRIGGER_TILE →（QUIZ／CARD 為其子狀態）
// → settle() 完成 SETTLE 並換手 → WAIT_ROLL；破產 → GAME_OVER。
// QUIZ/CARD 是 TRIGGER_TILE 等待玩家輸入的細分，不是獨立的合法轉移起點。
export const PHASE = {
  WAIT_ROLL: "WAIT_ROLL",
  MOVING: "MOVING",
  TRIGGER: "TRIGGER_TILE",
  QUIZ: "QUIZ",
  CARD: "CARD",
  CRISIS: "CRISIS",
  OVER: "GAME_OVER",
} as const;

export type Phase = (typeof PHASE)[keyof typeof PHASE];

const clone = (s: any) => structuredClone(s);
const current = (s: any) => s.players[s.turnIndex];

// 骰子的預期落點（CV 比對與假辨識接縫共用，避免公式散落）。
export function expectedTile(state: any, size: number) {
  return (current(state).position + state.dice + size) % size;
}

// GPU 銀行：全場總量固定（config.gpuTotal），玩家持有 + 銀行 = 總量。
// 正向獎勵由銀行撥出（不足只撥剩餘），負向與破產繳回銀行；不憑空增生。
function creditFromBank(state: any, p: any, amount: number) {
  const actual = Math.max(0, Math.min(amount, state.bank));
  state.bank -= actual;
  p.gpu += actual;
  return actual;
}

function debitToBank(state: any, p: any, amount: number) {
  const actual = Math.max(0, Math.min(amount, p.gpu));
  p.gpu -= actual;
  state.bank += actual;
  return actual;
}

// 單一 GPU 增減入口：正數由銀行撥出、負數繳回銀行；回傳實得/實繳與顯示文字。
// 撥付被截斷時在此寫入統一紀錄，避免各事件路徑各自複製規則。
function applyGpuDelta(state: any, p: any, amount: number) {
  const actual = amount > 0 ? creditFromBank(state, p, amount) : debitToBank(state, p, -amount);
  const truncated = amount > 0 && actual < amount;
  if (truncated) state.log.push(`銀行 GPU 已發完（${p.name} 實得 ${actual}/${amount}）`);
  return { actual, truncated, text: `${amount > 0 ? "+" : "−"}${actual} GPU` };
}

// 總量不變式：玩家持有 + 銀行餘額恆等於 config.gpuTotal。供測試與除錯驗證。
export function gpuCensus(state: any) {
  const held = state.players.reduce((sum: number, p: any) => sum + p.gpu, 0);
  return { held, bank: state.bank, total: held + state.bank };
}

// 可重現 PRNG（seed + index）：骰子、抽題、洗牌都走這裡，測試可重現。
function nextRandom(state: any) {
  let x = (state.rngSeed ^ Math.imul(state.rngIndex + 1, 2654435761)) >>> 0;
  state.rngIndex += 1;
  x ^= x << 13; x >>>= 0;
  x ^= x >>> 17;
  x ^= x << 5; x >>>= 0;
  return x / 4294967296;
}

function shuffle(state: any, ids: any) {
  const a = [...ids];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(state) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 依題目格 level 從未用過的同 level 題庫抽一題；該 level 用盡才重置該 level 的已用紀錄。
function drawQuestion(state: any, questions: any, level: number) {
  const poolAll = questions.questions.filter((q: any) => q.level === level);
  let pool = poolAll.filter((q: any) => !state.usedQuestions.includes(q.id));
  if (pool.length === 0) {
    const usedIds = new Set(poolAll.map((q: any) => q.id));
    state.usedQuestions = state.usedQuestions.filter((id: any) => !usedIds.has(id));
    pool = poolAll;
  }
  if (pool.length === 0) return null;
  const q = pool[Math.floor(nextRandom(state) * pool.length)];
  state.usedQuestions.push(q.id);
  return q;
}

// ---------- 建局 ----------

export function createGame({ players, config, board, cards, seed = 12345 }: any) {
  if (!Array.isArray(players) || players.length < config.playersMin || players.length > config.playersMax) {
    throw new Error(`players must be ${config.playersMin}..${config.playersMax}`);
  }
  const startIndex = Math.floor((seed >>> 0) % players.length);
  const bank = config.gpuTotal - config.initialGPU * players.length;
  if (!Number.isInteger(bank) || bank < 0) {
    throw new Error(`gpuTotal (${config.gpuTotal}) is smaller than initial allocation`);
  }
  const state: any = {
    phase: PHASE.WAIT_ROLL,
    players: players.map((name: any, i: any) => ({
      id: `p${i + 1}`,
      name,
      gpu: config.initialGPU,
      position: 0,
      skipTurns: 0,
      stats: {
        correct: 0,
        wrong: 0,
        topics: {},
        wrongIds: [],
        attempts: [],
        choices: [],
        crises: { total: 0, success: 0 },
        wagers: { double: 0, correct: 0, wrong: 0 },
      },
    })),
    bank,
    sharedRisk: 0,
    turnIndex: startIndex,
    turnSeq: 0,
    dice: 0,
    rngSeed: seed,
    rngIndex: 0,
    usedQuestions: [],
    deckState: { chance: [], fate: [] },
    pending: null,      // UI 必須呈現的事件
    banner: null,       // 全桌橫幅
    log: [],
    winnerIds: [],
    boardSize: board.tiles.length,
  };
  state.deckState = {
    chance: shuffle(state, cards.cards.filter((c: any) => c.deck === "chance" && c.status === "active").map((c: any) => c.id)),
    fate: shuffle(state, cards.cards.filter((c: any) => c.deck === "fate" && c.status === "active").map((c: any) => c.id)),
  };
  return state;
}

// ---------- 回合流程 ----------

export function canRoll(state: any) {
  return state.phase === PHASE.WAIT_ROLL && current(state).skipTurns <= 0;
}

// 當前玩家被暫停（skipTurns > 0）時由 UI 呼叫：遞減後換手，不擲骰。
export function passSkippedTurn(state: any) {
  if (state.phase !== PHASE.WAIT_ROLL) {
    throw new Error(`illegal transition: cannot pass skipped turn in ${state.phase}`);
  }
  const next = clone(state);
  const p = current(next);
  if (p.skipTurns <= 0) throw new Error("illegal transition: current player is not skipped");
  p.skipTurns -= 1;
  next.banner = `${p.name} 暫停一回合`;
  next.log.push(`${p.name} 暫停一回合（剩 ${p.skipTurns}）`);
  return advanceTurn(next);
}

export function rollDice(state: any, config: any) {
  if (!canRoll(state)) throw new Error(`illegal transition: cannot roll in ${state.phase}`);
  const next = clone(state);
  next.dice = 1 + Math.floor(nextRandom(next) * config.diceSides);
  next.phase = PHASE.MOVING;
  return next;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function movePlayer(state: any, config: any) {
  if (state.phase !== PHASE.MOVING) throw new Error(`illegal transition: cannot move in ${state.phase}`);
  const next = clone(state);
  const p = current(next);
  p.position = (p.position + next.dice) % next.boardSize;
  next.phase = PHASE.TRIGGER;
  return next;
}

// 依格位型別產生 pending 事件（QUIZ / CARD）或直接結算。
export function triggerTile(state: any, { board, questions, cards, config }: any) {
  if (state.phase !== PHASE.TRIGGER) throw new Error(`illegal transition: cannot trigger in ${state.phase}`);
  const next = clone(state);
  const p = current(next);
  const tile = board.tiles[p.position];

  if (tile.type === "start" || tile.type === "jail") {
    next.banner = tile.type === "start" ? `${p.name} 停在 GO` : `${p.name} 停在監獄格`;
    return settle(next, config);
  }

  if (tile.type === "event") {
    const e = tile.effect ?? {};
    let gpuText = "";
    if (typeof e.gpu === "number" && e.gpu !== 0) {
      gpuText = applyGpuDelta(next, p, e.gpu).text;
    }
    if (e.skipTurns) p.skipTurns = Math.max(p.skipTurns, e.skipTurns);
    if (e.goToJail) {
      const jail = board.tiles.find((t: any) => t.type === "jail");
      if (!jail) throw new Error(`board missing jail tile (event at ${tile.index})`);
      p.position = jail.index;
      // 入監暫停值由事件的效果決定（資料驅動），缺值時以事件自身的 skipTurns 為準
      p.skipTurns = Math.max(p.skipTurns, e.skipTurns ?? 1);
      next.banner = `${p.name} 違規訓練，進入監獄並暫停 ${p.skipTurns} 回合`;
    } else {
      next.banner = `${p.name} ${tile.name}：${gpuText}${e.skipTurns ? `暫停 ${e.skipTurns} 回合` : ""}`;
    }
    next.log.push(`${p.name} ${tile.name}${gpuText ? `：${gpuText}` : ""}`);
    return settle(next, config);
  }

  if (tile.type === "quiz") {
    if (typeof tile.level !== "number") throw new Error(`quiz tile ${tile.index} missing level`);
    const q = drawQuestion(next, questions, tile.level);
    if (!q) {
      next.log.push("題庫已用盡，跳過填空題");
      return settle(next, config);
    }
    next.pending = { kind: "quiz", question: q, tileIndex: tile.index };
    next.phase = PHASE.QUIZ;
    return next;
  }

  if (tile.type === "chance" || tile.type === "fate") {
    const deckName = tile.type;
    const deck = next.deckState[deckName];
    if (deck.length === 0) {
      deck.push(...shuffle(next, cards.cards
        .filter((c: any) => c.deck === deckName && c.status === "active")
        .map((c: any) => c.id)));
    }
    const cardId = deck.shift();
    const card = cards.cards.find((c: any) => c.id === cardId);
    next.pending = { kind: "card", card, deck: deckName };
    next.phase = PHASE.CARD;
    return next;
  }

  throw new Error(`unknown tile type: ${tile.type} at ${tile.index}`);
}

// ---------- 事件結算 ----------

// 答對獎勵的唯一計算入口（UI 顯示與結算共用，不重複公式）；缺 reward 欄位視為資料錯誤。
export function quizReward(question: any, config: any) {
  const reward = config.questionReward[String(question.level)];
  if (typeof reward !== "number") throw new Error(`missing questionReward for level ${question.level}`);
  return reward;
}

export function resolveQuiz(state: any, { correct, given, config, revealed }: any) {
  if (state.phase !== PHASE.QUIZ) throw new Error(`illegal transition: cannot resolve quiz in ${state.phase}`);
  const next = clone(state);
  const p = current(next);
  const q = next.pending.question;

  // 共同判定：直接看答案只公布正解與解析，不給分、不扣分、也不記為答錯。
  if (revealed) {
    p.stats.attempts.push({ questionId: q.id, given: given ?? "", correct: false, revealed: true });
    next.banner = `📖 ${p.name} 直接看答案（不計分）：${q.answers.join("、")}。${q.explanation}`;
    next.log.push(`${p.name} 直接看答案「${q.text.slice(0, 16)}…」不計分`);
    return settle(next, config);
  }

  if (correct) {
    const reward = quizReward(q, config);
    const payout = applyGpuDelta(next, p, reward);
    p.stats.correct += 1;
    p.stats.topics[q.topic] = (p.stats.topics[q.topic] ?? 0) + 1;
    next.banner = payout.truncated
      ? `✅ ${p.name} 答對 +${payout.actual} GPU（銀行 GPU 已發完）`
      : `✅ ${p.name} 答對 +${payout.actual} GPU`;
    next.log.push(`${p.name} 答對「${q.text.slice(0, 16)}…」＋${payout.actual} GPU`);
  } else {
    const paid = applyGpuDelta(next, p, -config.wrongPenalty);
    p.stats.wrong += 1;
    p.stats.wrongIds.push(q.id);
    next.banner = `❌ ${p.name} 答錯 −${paid.actual} GPU：${q.explanation}`;
    next.log.push(`${p.name} 答錯「${q.text.slice(0, 16)}…」−${paid.actual} GPU`);
  }
  p.stats.attempts.push({ questionId: q.id, given: given ?? "", correct: !!correct });
  return settle(next, config);
}

// 抉擇卡：玩家必須明確選 A／B；效果只有 GPU 與共享風險，移動／暫停留給事件格。
// 揭示內容由 UI 顯示，核心只負責結算與記錄，確保存檔與重新整理後結果一致。
export function resolveCard(state: any, ctx: any) {
  const { config, optionId } = ctx;
  if (state.phase !== PHASE.CARD) throw new Error(`illegal transition: cannot resolve card in ${state.phase}`);
  const next = clone(state);
  const p = current(next);
  const { card } = next.pending;
  const option = card.options?.find((o: any) => o.id === optionId);
  if (!option) throw new Error(`card option not found: ${optionId}`);

  const effect = option.effect ?? {};
  const gpu = typeof effect.gpu === "number" ? effect.gpu : 0;
  const risk = typeof effect.risk === "number" ? effect.risk : 0;

  let actualGpu = 0;
  let gpuText = "";
  if (gpu !== 0) {
    const payout = applyGpuDelta(next, p, gpu);
    actualGpu = gpu > 0 ? payout.actual : -payout.actual;
    gpuText = payout.text;
  }
  // 記錄實得／實繳，而非請求值；銀行發完時統計才不會高估。
  const maxRisk = config.sharedRiskMax;
  if (typeof maxRisk !== "number") throw new Error("missing sharedRiskMax in config");
  next.sharedRisk = Math.max(0, Math.min(maxRisk, (next.sharedRisk ?? 0) + risk));
  const riskText = risk === 0 ? "" : `風險 ${risk > 0 ? "+" : "−"}${Math.abs(risk)}`;
  p.stats.choices.push({ cardId: card.id, optionId: option.id, gpu: actualGpu, risk });

  const summary = [gpuText, riskText].filter(Boolean).join("・");
  next.banner = `${p.name} 選擇「${option.label}」${summary ? `：${summary}` : ""}`;
  next.log.push(`${p.name} 抽到「${card.title}」並選擇「${option.label}」${summary ? `（${summary}）` : ""}：${option.outcome}`);

  // 風險滿點的合作危機由工單 04 接手；工單 01 先完成風險累積與結算。
  return settle(next, config);
}

// ---------- 結算與勝負 ----------

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function settle(state: any, config: any) {
  if (![PHASE.TRIGGER, PHASE.QUIZ, PHASE.CARD].includes(state.phase)) {
    throw new Error(`illegal transition: cannot settle in ${state.phase}`);
  }
  const next = clone(state);
  const p = current(next);

  // 破產：GPU 歸零立即結束，GPU 最多者勝（同分比答對數，再同比並列）
  if (p.gpu <= 0) {
    p.gpu = 0;
    next.phase = PHASE.OVER;
    next.banner = `${p.name} 破產，遊戲結束`;
    next.winnerIds = rankPlayers(next)[0].ids;
    next.pending = null;
    return next;
  }

  return advanceTurn(next);
}

// 依序比較：GPU → 答對題數；同分合併
export function rankPlayers(state: any) {
  const rows = state.players.map((p: any) => ({
    ids: [p.id],
    name: p.name,
    gpu: p.gpu,
    correct: p.stats.correct,
  }));
  rows.sort((a: any, b: any) => b.gpu - a.gpu || b.correct - a.correct);
  const out = [];
  for (const r of rows) {
    const last = out[out.length - 1];
    if (last && last.gpu === r.gpu && last.correct === r.correct) {
      last.ids.push(...r.ids);
      continue;
    }
    out.push(r);
  }
  return out;
}

function advanceTurn(state: any) {
  // 呼叫端（settle/passSkippedTurn）已 clone，檔頭「不修改輸入」由守衛函式保證。
  const next = state;
  next.turnIndex = (next.turnIndex + 1) % next.players.length;
  // 單調遞增的回合序號：同一位玩家下一輪的 turnIndex 會重複，撤回封印需要唯一回合身分。
  next.turnSeq += 1;
  next.phase = PHASE.WAIT_ROLL;
  next.pending = null;
  return next;
}

// 把棋盤資訊掛進 state 供結算使用（不進 localStorage 的顯示層資料）
export function attachBoard(state: any, board: any) {
  const next = clone(state);
  next._board = board;
  next.boardSize = board.tiles.length;
  return next;
}
