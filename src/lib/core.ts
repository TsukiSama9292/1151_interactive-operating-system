// 遊戲核心狀態機與結算 — 純邏輯，不碰 DOM／WebGL／攝影機。
// 所有函式回傳「新的 state」（structuredClone），不修改輸入。
// 遊戲數值一律由呼叫者從 data/*.json 傳入，本檔不硬編。
// 流程：WAIT_ROLL → MOVING → TRIGGER_TILE →（QUIZ／CARD 為其子狀態）
// → settle() 完成 SETTLE 並換手 → WAIT_ROLL；破產 → GAME_OVER。
// QUIZ/CARD 是 TRIGGER_TILE 等待玩家輸入的細分，不是獨立的合法轉移起點。
import { correctAnswerText, isCorrectAnswer } from "./ui";
import type { QuizAttempt } from "./types";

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

// 合作危機牌堆：與卡片牌堆同規則，同局不重複，抽完才重新洗牌。
function drawCrisis(state: any, crises: any) {
  const all = Array.isArray(crises?.crises) ? crises.crises : [];
  if (all.length === 0) return null;
  if (state.deckState.crisis.length === 0) {
    state.deckState.crisis.push(...shuffle(state, all.map((c: any) => c.id)));
  }
  const id = state.deckState.crisis.shift();
  return all.find((c: any) => c.id === id) ?? null;
}

// ---------- 建局 ----------

export function createGame({ players, config, board, cards, crises, seed = 12345 }: any) {
  if (!Array.isArray(players) || players.length < config.playersMin || players.length > config.playersMax) {
    throw new Error(`players must be ${config.playersMin}..${config.playersMax}`);
  }
  if (!Array.isArray(crises?.crises) || crises.crises.length === 0) {
    throw new Error("crises data is required");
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
    deckState: { chance: [], fate: [], crisis: [] },
    pending: null,      // UI 必須呈現的事件
    banner: null,       // 全桌橫幅
    log: [],
    winnerIds: [],
    boardSize: board.tiles.length,
  };
  state.deckState = {
    chance: shuffle(state, cards.cards.filter((c: any) => c.deck === "chance" && c.status === "active").map((c: any) => c.id)),
    fate: shuffle(state, cards.cards.filter((c: any) => c.deck === "fate" && c.status === "active").map((c: any) => c.id)),
    crisis: shuffle(state, (crises?.crises ?? []).map((c: any) => c.id)),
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
      next.log.push("題庫已用盡，跳過題目");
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

// 觀看影片提示後的獎勵折半規則：四捨五入；UI 與核心共用同一個函式。
export function hintedReward(amount: number) {
  return Math.round(amount / 2);
}

// 答對獎勵的唯一計算入口（UI 顯示與結算共用，不重複公式）；缺 reward 欄位視為資料錯誤。
// 已看影片提示時，先套用加碼倍率再折半（四捨五入），與規則文件一致。
export function quizReward(
  question: any,
  config: any,
  { hinted = false, wager = false }: { hinted?: boolean; wager?: boolean } = {},
) {
  const base = config.questionReward[String(question.level)];
  if (typeof base !== "number") throw new Error(`missing questionReward for level ${question.level}`);
  const multiplier = wager ? config.wagerMultiplier : 1;
  if (wager && (!Number.isInteger(multiplier) || multiplier < 2)) {
    throw new Error(`invalid wagerMultiplier: ${config.wagerMultiplier}`);
  }
  const full = wager ? base * multiplier : base;
  return hinted ? hintedReward(full) : full;
}

export function resolveQuiz(state: any, { given, config, revealed, wager = false }: any) {
  if (state.phase !== PHASE.QUIZ) throw new Error(`illegal transition: cannot resolve quiz in ${state.phase}`);
  // 答案一律由核心以共用判定函式重算；呼叫端不得只傳 correct 繞過判定。
  if (typeof given !== "string") throw new Error("quiz answer must be provided as a string");
  const next = clone(state);
  const p = current(next);
  const q = next.pending.question;

  // 共同判定：直接看答案只公布正解與解析，不給分、不扣分、也不記為答錯。
  if (revealed) {
    p.stats.attempts.push({ questionId: q.id, given, correct: false, revealed: true });
    next.banner = `📖 ${p.name} 直接看答案（不計分）：${correctAnswerText(q)}。${q.explanation}`;
    next.log.push(`${p.name} 直接看答案「${q.text.slice(0, 16)}…」不計分`);
    return settle(next, config);
  }

  // 加碼倍率只從 config 讀；設定壞掉就丟例外，不用預設值靜默吞掉。
  const multiplier = wager ? config.wagerMultiplier : 1;
  if (wager && (!Number.isInteger(multiplier) || multiplier < 2)) {
    throw new Error(`invalid wagerMultiplier: ${config.wagerMultiplier}`);
  }

  const judged = isCorrectAnswer(q, given);

  // 影片提示狀態寫在 pending（存檔可驗證），不信任 UI 傳入的旗標。
  const hinted = next.pending?.hintUsed === true;

  if (judged) {
    const reward = quizReward(q, config, { hinted, wager });
    const payout = applyGpuDelta(next, p, reward);
    p.stats.correct += 1;
    p.stats.topics[q.topic] = (p.stats.topics[q.topic] ?? 0) + 1;
    const label = wager ? "加碼答對" : "答對";
    const hintNote = hinted ? "（影片提示獎勵減半）" : "";
    next.banner = payout.truncated
      ? `✅ ${p.name} ${label} +${payout.actual} GPU${hintNote}（銀行 GPU 已發完）`
      : `✅ ${p.name} ${label} +${payout.actual} GPU${hintNote}`;
    next.log.push(`${p.name} ${label}「${q.text.slice(0, 16)}…」＋${payout.actual} GPU${hintNote}`);
  } else {
    const paid = applyGpuDelta(next, p, -config.wrongPenalty * multiplier);
    p.stats.wrong += 1;
    p.stats.wrongIds.push(q.id);
    const label = wager ? "加碼答錯" : "答錯";
    next.banner = `❌ ${p.name} ${label} −${paid.actual} GPU：${q.explanation}`;
    next.log.push(`${p.name} ${label}「${q.text.slice(0, 16)}…」−${paid.actual} GPU`);
  }
  // 加碼統計集中在結算尾端：次數與結果只記一次，答對／答錯分支不再各寫一份。
  if (wager) {
    p.stats.wagers.double += 1;
    p.stats.wagers[judged ? "correct" : "wrong"] += 1;
  }
  const attempt: QuizAttempt = { questionId: q.id, given, correct: judged };
  // 另記玩家選的 option id（統一轉大寫，與判定一致）；錯題回顧才能顯示「你選了什麼」。
  if (given.length > 0) {
    attempt.optionId = given.trim().toUpperCase();
  }
  p.stats.attempts.push(attempt);
  return settle(next, config);
}

// 抉擇卡：玩家必須明確選 A／B／C；每個選項有自己的結果機率表，
// 選定後才用遊戲種子（rngSeed／rngIndex）抽出這次的結果與 GPU／共享風險效果。
// 隨機結果只含 GPU 與共享風險，移動／暫停留給事件格。
function findCardOption(card: any, optionId: string) {
  const option = card?.options?.find((o: any) => o.id === optionId);
  if (!option) throw new Error(`card option not found: ${optionId}`);
  return option;
}

// 依權重抽出一個結果；只推進傳入 rng 物件的 rngIndex（呼叫端決定是否寫回狀態）。
function pickCardOutcome(rng: any, option: any) {
  const outcomes = Array.isArray(option?.outcomes) ? option.outcomes : [];
  if (outcomes.length === 0) throw new Error(`card option ${option.id} has no outcomes`);
  let total = 0;
  for (const outcome of outcomes) {
    if (!outcome || !Number.isInteger(outcome.weight) || outcome.weight <= 0) {
      throw new Error(`invalid card outcome weight for option ${option.id}`);
    }
    total += outcome.weight;
  }
  let roll = nextRandom(rng) * total;
  for (let i = 0; i < outcomes.length; i++) {
    roll -= outcomes[i].weight;
    if (roll < 0) return { outcomeIndex: i, outcome: outcomes[i] };
  }
  const last = outcomes.length - 1;
  return { outcomeIndex: last, outcome: outcomes[last] };
}

// 提供 UI 在送出前預覽「這次會抽到什麼結果」：以複本推進 rngIndex，不改動遊戲狀態。
// resolveCard 對同一份狀態會抽出相同結果，因此揭示內容與實際結算一致。
export function rollCardOutcome(state: any, optionId: string): {
  optionId: string; label: string; outcomeIndex: number; effect: any; outcome: string;
} {
  if (state.phase !== PHASE.CARD) throw new Error(`illegal transition: cannot roll card in ${state.phase}`);
  const option = findCardOption(state.pending?.card, optionId);
  const rngCursor = { rngSeed: state.rngSeed, rngIndex: state.rngIndex };
  const picked = pickCardOutcome(rngCursor, option);
  return {
    optionId: option.id,
    label: option.label,
    outcomeIndex: picked.outcomeIndex,
    effect: { ...(picked.outcome.effect ?? {}) },
    outcome: picked.outcome.outcome,
  };
}

export function resolveCard(state: any, ctx: any) {
  const { config, optionId, crises } = ctx;
  if (state.phase !== PHASE.CARD) throw new Error(`illegal transition: cannot resolve card in ${state.phase}`);
  const next = clone(state);
  const p = current(next);
  const { card } = next.pending;
  const option = findCardOption(card, optionId);
  const picked = pickCardOutcome(next, option);
  const rolled = picked.outcome;

  const effect = rolled.effect ?? {};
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
  const riskBefore = next.sharedRisk ?? 0;
  next.sharedRisk = Math.max(0, Math.min(maxRisk, riskBefore + risk));
  const actualRisk = next.sharedRisk - riskBefore;
  const riskText = actualRisk === 0 ? "" : `風險 ${actualRisk > 0 ? "+" : "−"}${Math.abs(actualRisk)}`;
  p.stats.choices.push({ cardId: card.id, optionId: option.id, gpu: actualGpu, risk: actualRisk });

  const summary = [gpuText, riskText].filter(Boolean).join("・");
  next.banner = `${p.name} 選擇「${option.label}」${summary ? `：${summary}` : ""}。${rolled.outcome}`;
  next.log.push(`${p.name} 抽到「${card.title}」並選擇「${option.label}」${summary ? `（${summary}）` : ""}：${rolled.outcome}`);

  // 風險滿點：先套用卡片 GPU、破產優先，再進入合作危機（危機不跳過當前玩家）。
  if (next.sharedRisk >= maxRisk) {
    next.pending = null;
    if (p.gpu <= 0) {
      p.gpu = 0;
      return endGame(next, `${p.name} 破產，遊戲結束`);
    }
    const crisis = drawCrisis(next, crises);
    if (!crisis) throw new Error("missing crisis data when shared risk reaches max");
    next.pending = { kind: "crisis", crisis, triggerCardId: card.id };
    next.phase = PHASE.CRISIS;
    next.banner = `⚠️ AI 風險滿點：全桌進入合作危機「${crisis.title}」`;
    next.log.push(`AI 風險達到 ${maxRisk}，觸發合作危機「${crisis.title}」`);
    return next;
  }

  return settle(next, config);
}

// 合作危機：全桌共用一個情境，選出較好的治理做法。
// 成功風險歸零、全桌由銀行加 GPU；失敗風險降半、全桌繳回 GPU。
// 危機結束才 SETTLE 換手；任一玩家因失敗破產則立即結束。
export function resolveCrisis(state: any, { config, optionId }: any) {
  if (state.phase !== PHASE.CRISIS) throw new Error(`illegal transition: cannot resolve crisis in ${state.phase}`);
  if (state.pending?.kind !== "crisis") throw new Error("illegal transition: crisis pending is missing");
  const next = clone(state);
  const { crisis } = next.pending;
  const option = crisis.options?.find((o: any) => o.id === optionId);
  if (!option) throw new Error(`crisis option not found: ${optionId}`);

  const success = option.correct === true;
  for (const p of next.players) {
    p.stats.crises.total += 1;
    if (success) p.stats.crises.success += 1;
  }

  if (success) {
    const gain = config.crisisSuccessGpu;
    if (!Number.isInteger(gain) || gain < 0) throw new Error("invalid crisisSuccessGpu in config");
    next.sharedRisk = 0;
    let truncated = false;
    let actualTotal = 0;
    const gains: string[] = [];
    for (const p of next.players) {
      const payout = applyGpuDelta(next, p, gain);
      truncated = truncated || payout.truncated;
      actualTotal += payout.actual;
      gains.push(`${p.name} +${payout.actual}`);
    }
    const gainText = truncated ? `全桌共 +${actualTotal} GPU（銀行不足，只撥剩餘）` : `全桌各 +${gain} GPU`;
    next.banner = `🤝 合作危機成功「${crisis.title}」：風險歸零，${gainText}。${option.outcome}解析：${crisis.lesson}`;
    next.log.push(`合作危機「${crisis.title}」成功（${option.id}．${option.label}）：風險歸零，${gainText}（${gains.join("、")}）`);
    next.log.push(`解析：${crisis.lesson}`);
    next.pending = null;
    next.phase = PHASE.TRIGGER;
    return settle(next, config);
  }

  const rawPenalty = config.crisisFailureGpu;
  const riskAfter = config.crisisFailureRisk;
  if (!Number.isInteger(rawPenalty) || rawPenalty > 0) throw new Error("invalid crisisFailureGpu in config");
  if (!Number.isInteger(riskAfter) || riskAfter < 0) throw new Error("invalid crisisFailureRisk in config");
  const penalty = Math.abs(rawPenalty);
  const maxRisk = config.sharedRiskMax;
  if (!Number.isInteger(maxRisk) || maxRisk <= 0) throw new Error("invalid sharedRiskMax in config");
  next.sharedRisk = Math.max(0, Math.min(maxRisk, riskAfter));

  const paid: string[] = [];
  let actualTotal = 0;
  let short = false;
  for (const p of next.players) {
    const payout = applyGpuDelta(next, p, -penalty);
    actualTotal += payout.actual;
    short = short || payout.actual < penalty;
    paid.push(`${p.name} −${payout.actual}`);
  }
  const paidText = short ? `全桌共 −${actualTotal} GPU（部分玩家餘額不足）` : `全桌各 −${penalty} GPU`;
  const correct = crisis.options.find((o: any) => o.correct === true);
  const correction = correct ? `較佳做法「${correct.label}」。` : "";
  next.banner = `💥 合作危機失敗「${crisis.title}」：風險降為 ${next.sharedRisk}，${paidText}。${option.outcome}${correction}解析：${crisis.lesson}`;
  next.log.push(`合作危機「${crisis.title}」失敗（${option.id}．${option.label}）：風險降為 ${next.sharedRisk}，${paidText}（${paid.join("、")}）`);
  if (correct) next.log.push(`正確做法「${correct.label}」：${correct.outcome}`);
  next.log.push(`解析：${crisis.lesson}`);

  const bankrupt = next.players.filter((p: any) => p.gpu <= 0);
  if (bankrupt.length > 0) {
    for (const p of bankrupt) p.gpu = 0;
    return endGame(next, `💥 合作危機失敗：${bankrupt.map((p: any) => p.name).join("、")} 破產，遊戲結束`);
  }
  next.pending = null;
  next.phase = PHASE.TRIGGER;
  return settle(next, config);
}

// ---------- 結算與勝負 ----------

// 破產結束：立即 GAME_OVER，依 GPU → 答對題數排名；待處理事件清空。
function endGame(next: any, message: string) {
  next.phase = PHASE.OVER;
  next.pending = null;
  next.banner = message;
  next.winnerIds = rankPlayers(next)[0].ids;
  return next;
}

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
    return endGame(next, `${p.name} 破產，遊戲結束`);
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
