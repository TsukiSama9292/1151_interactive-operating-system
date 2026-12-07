// 遊戲核心狀態機與結算 — 純邏輯，不碰 DOM／WebGL／攝影機。
// 所有函式回傳「新的 state」（structuredClone），不修改輸入。
// 遊戲數值一律由呼叫者從 data/*.json 傳入，本檔不硬編。
// 流程：WAIT_ROLL → MOVING → TRIGGER_TILE →（QUIZ／CARD／STATION 為其子狀態）
// → settle() 完成 SETTLE 並換手 → WAIT_ROLL；破產 → GAME_OVER。
// QUIZ/CARD/STATION 是 TRIGGER_TILE 等待玩家輸入的細分，不是獨立的合法轉移起點。
export const PHASE = {
  WAIT_ROLL: "WAIT_ROLL",
  MOVING: "MOVING",
  TRIGGER: "TRIGGER_TILE",
  QUIZ: "QUIZ",
  CARD: "CARD",
  STATION: "STATION",
  OVER: "GAME_OVER",
} as const;

export type Phase = (typeof PHASE)[keyof typeof PHASE];

const clone = (s: any) => structuredClone(s);
const current = (s: any) => s.players[s.turnIndex];

// 骰子的預期落點（CV 比對與假辨識接縫共用，避免公式散落）。
export function expectedTile(state: any, size: number) {
  return (current(state).position + state.dice + size) % size;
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

// 從未用過的題庫抽一題；題庫用盡回 null，絕不重複出題。
function drawQuestion(state: any, questions: any) {
  const pool = questions.questions.filter((q: any) => !state.usedQuestions.includes(q.id));
  if (pool.length === 0) return null;
  const q = pool[Math.floor(nextRandom(state) * pool.length)];
  state.usedQuestions.push(q.id);
  return q;
}

// ---------- 建局 ----------

export function createGame({ players, config, board, cards, seed = 12345 }: any) {
  const state: any = {
    phase: PHASE.WAIT_ROLL,
    players: players.map((name: any, i: any) => ({
      id: `p${i + 1}`,
      name,
      gpu: config.initialGPU,
      position: 0,
      skipTurns: 0,
      stations: [],
      stats: { correct: 0, wrong: 0, topics: {}, wrongIds: [] },
      lastQuizCorrect: null,
    })),
    turnIndex: 0,
    dice: 0,
    rngSeed: seed,
    rngIndex: 0,
    usedQuestions: [],
    deckState: { chance: [], fate: [] },
    pending: null,      // UI 必須呈現的事件
    banner: null,       // 全桌橫幅
    log: [],
    winnerIds: [],
    hintUsed: false,
    boardSize: board.tiles.length,
  };
  state.deckState = {
    chance: shuffle(state, cards.cards.filter((c: any) => c.deck === "chance").map((c: any) => c.id)),
    fate: shuffle(state, cards.cards.filter((c: any) => c.deck === "fate").map((c: any) => c.id)),
  };
  return state;
}

// ---------- 回合流程 ----------

export function canRoll(state: any) {
  return state.phase === PHASE.WAIT_ROLL;
}

export function rollDice(state: any, config: any) {
  if (!canRoll(state)) throw new Error(`illegal transition: cannot roll in ${state.phase}`);
  const next = clone(state);
  next.dice = 1 + Math.floor(nextRandom(next) * config.diceSides);
  next.phase = PHASE.MOVING;
  return next;
}

export function movePlayer(state: any, config: any) {
  if (state.phase !== PHASE.MOVING) throw new Error(`illegal transition: cannot move in ${state.phase}`);
  const next = clone(state);
  const p = current(next);
  const before = p.position;
  p.position = (p.position + next.dice) % next.boardSize;
  if (before + next.dice >= next.boardSize || p.position === 0) {
    p.gpu += config.passStartGPU;
    next.log.push(`${p.name} 過起點 +${config.passStartGPU} GPU`);
  }
  next.phase = PHASE.TRIGGER;
  return next;
}

// 依格位型別產生 pending 事件（QUIZ / CARD / STATION）或直接結算。
export function triggerTile(state: any, { board, questions, cards, config }: any) {
  if (state.phase !== PHASE.TRIGGER) throw new Error(`illegal transition: cannot trigger in ${state.phase}`);
  const next = clone(state);
  const p = current(next);
  const tile = board.tiles[p.position];

  if (tile.type === "start") {
    next.banner = `${p.name} 停在起點`;
    return settle(next, config);
  }

  if (tile.type === "charging") {
    p.gpu += config.chargeBonusGPU;
    p.skipTurns += config.chargeRestTurns;
    next.banner = `${p.name} 充電休息 ${config.chargeRestTurns} 回合，+${config.chargeBonusGPU} GPU`;
    return settle(next, config);
  }

  if (tile.type === "quiz") {
    const q = drawQuestion(next, questions);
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
      deck.push(...shuffle(next, cards.cards.filter((c: any) => c.deck === deckName).map((c: any) => c.id)));
    }
    const cardId = deck.shift();
    const card = cards.cards.find((c: any) => c.id === cardId);
    next.pending = { kind: "card", card, deck: deckName };
    next.phase = PHASE.CARD;
    return next;
  }

  if (tile.type === "station") {
    const owner = next.players.find((pl: any) => pl.stations.includes(tile.index));
    next.pending = {
      kind: "station",
      tile,
      ownerId: owner ? owner.id : null,
      canBuy: !owner && p.gpu >= tile.price,
      toll: owner && owner.id !== p.id ? effectiveToll(owner, tile, config) : 0,
      canPay: !!owner && owner.id !== p.id,
    };
    next.phase = PHASE.STATION;
    return next;
  }

  return settle(next, config);
}

function effectiveToll(owner: any, tile: any, config: any) {
  const base = tile.toll;
  if (owner.lastQuizCorrect === true) return Math.round(base * config.tollMultiplierCorrect);
  if (owner.lastQuizCorrect === false) return Math.round(base * config.tollMultiplierWrong);
  return base;
}

// ---------- 事件結算 ----------

// 答對獎勵的唯一計算入口（UI 顯示與結算共用，不重複公式）。
export function quizReward(question: any, config: any, bonus?: { bonus: number; penalty: number }) {
  return config.questionReward[String(question.level)] + (bonus?.bonus ?? 0);
}

export function resolveQuiz(state: any, { correct, config }: any) {
  if (state.phase !== PHASE.QUIZ) throw new Error(`illegal transition: cannot resolve quiz in ${state.phase}`);
  const next = clone(state);
  const p = current(next);
  const q = next.pending.question;
  const bonus = next.pending.bonus; // 卡片加成 { bonus, penalty }

  if (correct) {
    const reward = quizReward(q, config, bonus);
    p.gpu += reward;
    p.stats.correct += 1;
    p.stats.topics[q.topic] = (p.stats.topics[q.topic] ?? 0) + 1;
    p.lastQuizCorrect = true;
    next.banner = `✅ ${p.name} 答對 ${q.topicLabel ?? q.topic} +${reward} GPU`;
  } else {
    const penalty = config.wrongPenalty + (bonus?.penalty ?? 0);
    p.gpu -= penalty;
    p.stats.wrong += 1;
    p.stats.wrongIds.push(q.id);
    p.lastQuizCorrect = false;
    next.banner = `❌ ${p.name} 答錯 −${penalty} GPU：${q.explanation}`;
  }
  next.log.push(`${p.name} ${correct ? "答對" : "答錯"}「${q.text.slice(0, 16)}…」`);
  return settle(next, config);
}

export function useHint(state: any, config: any) {
  if (state.phase !== PHASE.QUIZ || state.hintUsed) throw new Error("hint not available");
  const next = clone(state);
  const q = next.pending.question;
  const bonus = next.pending.bonus ?? { bonus: 0, penalty: 0 };
  // 提示使獎勵減半：扣掉的點數寫入 bonus，結算時自然生效，UI 不碰規則。
  const reduction = Math.floor(config.questionReward[String(q.level)] * (1 - config.hintRewardRatio));
  next.hintUsed = true;
  next.pending = {
    ...next.pending,
    hint: makeHint(q),
    bonus: { ...bonus, bonus: bonus.bonus - reduction },
  };
  return next;
}

function makeHint(q: any) {
  const ans = q.answers[0];
  return `提示：${ans.length} 個字，開頭「${ans[0]}」`;
}

export function resolveCard(state: any, ctx: any) {
  const { config, board, questions, cards } = ctx;
  if (state.phase !== PHASE.CARD) throw new Error(`illegal transition: cannot resolve card in ${state.phase}`);
  const next = clone(state);
  const p = current(next);
  const { card } = next.pending;
  const e = card.effect ?? {};
  let moved = false;

  if (e.gpu) p.gpu += e.gpu;
  if (e.allPay) {
    for (const pl of next.players) if (pl.id !== p.id) pl.gpu -= e.allPay;
    next.banner = `所有其他玩家各支付 ${e.allPay} GPU`;
  }
  if (e.move) {
    const size = next.boardSize; // 由 board.json 的格數推得，不硬編
    const before = p.position;
    p.position = (p.position + e.move + size) % size;
    if (e.move > 0 && before + e.move >= size) p.gpu += config.passStartGPU;
    moved = true;
  }
  if (e.skip) p.skipTurns += e.skip;
  if (e.difficultyUp) next.difficultyUp = (next.difficultyUp ?? 0) + e.difficultyUp;

  next.log.push(`${p.name} 抽到「${card.title}」：${card.knowledge}`);

  // 需要抽題的卡：轉入 QUIZ 並帶加成
  if (e.drawQuestion) {
    const q = drawQuestion(next, questions);
    if (!q) {
      next.log.push("題庫已用盡，卡片不加題");
      return settle(next, config);
    }
    next.pending = {
      kind: "quiz",
      question: q,
      bonus: { bonus: e.bonusOnCorrect ?? 0, penalty: Math.abs(e.penaltyOnWrong ?? 0) },
      fromCard: card.title,
    };
    next.phase = PHASE.QUIZ;
    return next;
  }

  // 卡片移動後若落在事件格，再觸發一次（深度限制防迴圈）
  if (moved) {
    next.moveDepth = (next.moveDepth ?? 0) + 1;
    if (next.moveDepth <= config.maxTileTriggerDepth) {
      next.phase = PHASE.TRIGGER;
      next.pending = null;
      return triggerTile(next, { board, questions, cards, config });
    }
  }

  next.moveDepth = 0;
  return settle(next, config);
}

// 拒絕購買／支付過路費（過路費不足時不得拒絕）
export function resolveStation(state: any, { action, config }: any) {
  if (state.phase !== PHASE.STATION) throw new Error(`illegal transition: cannot resolve station in ${state.phase}`);
  const next = clone(state);
  const p = current(next);
  const { tile, ownerId, canBuy, toll, canPay } = next.pending;

  if (action === "buy") {
    if (!canBuy) throw new Error("cannot buy");
    p.gpu -= tile.price;
    p.stations.push(tile.index);
    next.banner = `${p.name} 購買 ${tile.name}（${tile.price} GPU）`;
  } else if (action === "pay") {
    if (!canPay) throw new Error("nothing to pay");
    // 現金不足仍須支付：餘額轉為負，交給 settle() 半價變賣／破產結算。
    const paid = Math.min(Math.max(p.gpu, 0), toll);
    p.gpu -= toll;
    const owner = next.players.find((pl: any) => pl.id === ownerId);
    if (owner) owner.gpu += paid;
    next.banner = p.gpu < 0
      ? `${p.name} 現金不足支付 ${toll} GPU，變賣算力站中`
      : `✅ ${p.name} 支付過路費 ${toll} GPU 給 ${owner.name}`;
  } else if (action === "decline") {
    if (canPay) throw new Error("cannot decline: toll is owed");
    if (canBuy) next.banner = `${p.name} 放棄購買 ${tile.name}`;
  } else {
    throw new Error(`unknown station action: ${action}`);
  }
  return settle(next, config);
}

// ---------- 結算與勝負 ----------

export function settle(state: any, config: any) {
  const next = clone(state);
  const p = current(next);

  // 破產：現金為負 → 半價變賣 → 仍不足即破產，遊戲立即結束
  if (p.gpu < 0) {
    while (p.gpu < 0 && p.stations.length > 0) {
      const idx = p.stations.pop();
      const tile = next._board?.tiles[idx];
      const gain = Math.round((tile?.price ?? 0) * config.sellRatio);
      p.gpu += gain;
      next.log.push(`${p.name} 變賣算力站 +${gain} GPU`);
    }
  }
  if (p.gpu < 0) {
    next.phase = PHASE.OVER;
    next.banner = `${p.name} 破產，遊戲結束`;
    next.winnerIds = rankPlayers(next)[0].ids;
    next.pending = null;
    return next;
  }

  return advanceTurn(next);
}

// 依序比較：GPU → 算力站總值 → 答對題數；同分合併
export function rankPlayers(state: any) {
  const rows = state.players.map((p: any) => ({
    ids: [p.id],
    name: p.name,
    gpu: p.gpu,
    stationValue: p.stations.reduce((sum: any, idx: any) => sum + (state._board?.tiles[idx]?.price ?? 0), 0),
    correct: p.stats.correct,
  }));
  rows.sort((a: any, b: any) => b.gpu - a.gpu || b.stationValue - a.stationValue || b.correct - a.correct);
  const out = [];
  for (const r of rows) {
    const last = out[out.length - 1];
    if (last && last.gpu === r.gpu && last.stationValue === r.stationValue && last.correct === r.correct) {
      last.ids.push(...r.ids);
      continue;
    }
    out.push(r);
  }
  return out;
}

function advanceTurn(state: any) {
  const next = state;
  // 先換到下一位，再跳過暫停中的玩家
  next.turnIndex = (next.turnIndex + 1) % next.players.length;
  let guard = 0;
  while (next.players[next.turnIndex].skipTurns > 0 && guard++ < next.players.length * 4) {
    const skipped = next.players[next.turnIndex];
    skipped.skipTurns -= 1;
    next.log.push(`${skipped.name} 暫停一回合（剩 ${skipped.skipTurns}）`);
    next.turnIndex = (next.turnIndex + 1) % next.players.length;
  }
  next.phase = PHASE.WAIT_ROLL;
  next.pending = null;
  next.hintUsed = false;
  next.moveDepth = 0;
  return next;
}

// 把棋盤資訊掛進 state 供結算使用（不進 localStorage 的顯示層資料）
export function attachBoard(state: any, board: any) {
  const next = clone(state);
  next._board = board;
  next.boardSize = board.tiles.length;
  return next;
}
