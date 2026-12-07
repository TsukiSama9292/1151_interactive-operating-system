// 遊戲核心狀態機與結算 — 純邏輯，不碰 DOM／WebGL／攝影機。
// 所有函式回傳「新的 state」（structuredClone），不修改輸入。
// 遊戲數值一律由呼叫者從 data/*.json 傳入，本檔不硬編。

export const PHASE = {
  WAIT_ROLL: "WAIT_ROLL",
  MOVING: "MOVING",
  TRIGGER: "TRIGGER_TILE",
  QUIZ: "QUIZ",
  CARD: "CARD",
  STATION: "STATION",
  OVER: "GAME_OVER",
};

const clone = (s) => structuredClone(s);
const current = (s) => s.players[s.turnIndex];

// 可重現 PRNG（seed + index）：骰子、抽題、洗牌都走這裡，測試可重現。
function nextRandom(state) {
  let x = (state.rngSeed ^ Math.imul(state.rngIndex + 1, 2654435761)) >>> 0;
  state.rngIndex += 1;
  x ^= x << 13; x >>>= 0;
  x ^= x >>> 17;
  x ^= x << 5; x >>>= 0;
  return x / 4294967296;
}

function shuffle(state, ids) {
  const a = [...ids];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(state) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------- 建局 ----------

export function createGame({ players, config, board, cards, seed = 12345 }) {
  const state = {
    phase: PHASE.WAIT_ROLL,
    players: players.map((name, i) => ({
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
    deck: { chance: [], fate: [] },
    pending: null,      // UI 必須呈現的事件
    banner: null,       // 全桌橫幅
    log: [],
    winnerIds: [],
    hintUsed: false,
    boardSize: board.tiles.length,
  };
  state.deck = {
    chance: shuffle(state, cards.cards.filter((c) => c.deck === "chance").map((c) => c.id)),
    fate: shuffle(state, cards.cards.filter((c) => c.deck === "fate").map((c) => c.id)),
  };
  return state;
}

// ---------- 回合流程 ----------

export function canRoll(state) {
  return state.phase === PHASE.WAIT_ROLL;
}

export function rollDice(state, config) {
  if (!canRoll(state)) throw new Error(`illegal transition: cannot roll in ${state.phase}`);
  const next = clone(state);
  next.dice = 1 + Math.floor(nextRandom(next) * config.diceSides);
  next.phase = PHASE.MOVING;
  return next;
}

export function movePlayer(state, config) {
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
export function triggerTile(state, { board, questions, cards, config }) {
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
    const pool = questions.questions.filter((q) => !next.usedQuestions.includes(q.id));
    const q = pool.length ? pool[Math.floor(nextRandom(next) * pool.length)] : questions.questions[0];
    next.usedQuestions.push(q.id);
    next.pending = { kind: "quiz", question: q, tileIndex: tile.index };
    next.phase = PHASE.QUIZ;
    return next;
  }

  if (tile.type === "chance" || tile.type === "fate") {
    const deckName = tile.type;
    const deck = next.deck[deckName];
    if (deck.length === 0) {
      deck.push(...shuffle(next, cards.cards.filter((c) => c.deck === deckName).map((c) => c.id)));
    }
    const cardId = deck.shift();
    const card = cards.cards.find((c) => c.id === cardId);
    next.pending = { kind: "card", card, deck: deckName };
    next.phase = PHASE.CARD;
    return next;
  }

  if (tile.type === "station") {
    const owner = next.players.find((pl) => pl.stations.includes(tile.index));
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

function effectiveToll(owner, tile, config) {
  const base = tile.toll;
  if (owner.lastQuizCorrect === true) return Math.round(base * config.tollMultiplierCorrect);
  if (owner.lastQuizCorrect === false) return Math.round(base * config.tollMultiplierWrong);
  return base;
}

// ---------- 事件結算 ----------

export function resolveQuiz(state, { correct, config }) {
  if (state.phase !== PHASE.QUIZ) throw new Error(`illegal transition: cannot resolve quiz in ${state.phase}`);
  const next = clone(state);
  const p = current(next);
  const q = next.pending.question;
  const bonus = next.pending.bonus; // 卡片加成 { bonus, penalty }

  if (correct) {
    const reward = config.questionReward[String(q.level)] + (bonus?.bonus ?? 0);
    p.gpu += reward;
    p.stats.correct += 1;
    p.stats.topics[q.topic] = (p.stats.topics[q.topic] ?? 0) + 1;
    p.lastQuizCorrect = true;
    next.banner = `${p.name} 答對 ${q.topicLabel ?? q.topic} +${reward} GPU`;
  } else {
    const penalty = config.wrongPenalty + (bonus?.penalty ?? 0);
    p.gpu -= penalty;
    p.stats.wrong += 1;
    p.stats.wrongIds.push(q.id);
    p.lastQuizCorrect = false;
    next.banner = `${p.name} 答錯 −${penalty} GPU：${q.explanation}`;
  }
  next.log.push(`${p.name} ${correct ? "答對" : "答錯"}「${q.text.slice(0, 16)}…」`);
  return settle(next, config);
}

export function useHint(state, config) {
  if (state.phase !== PHASE.QUIZ || state.hintUsed) throw new Error("hint not available");
  const next = clone(state);
  next.hintUsed = true;
  next.pending = { ...next.pending, hint: makeHint(next.pending.question) };
  return next;
}

function makeHint(q) {
  const ans = q.answers[0];
  return `提示：${ans.length} 個字，開頭「${ans[0]}」`;
}

export function resolveCard(state, ctx) {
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
    const size = next.players[0] !== undefined ? board.tiles.length : 24;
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
    const pool = questions.questions.filter((q) => !next.usedQuestions.includes(q.id));
    const q = pool.length ? pool[Math.floor(nextRandom(next) * pool.length)] : questions.questions[0];
    next.usedQuestions.push(q.id);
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
export function resolveStation(state, { action, config }) {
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
    if (p.gpu < toll) throw new Error("insufficient GPU to pay toll — sell or bankrupt");
    p.gpu -= toll;
    const owner = next.players.find((pl) => pl.id === ownerId);
    owner.gpu += toll;
    next.banner = `${p.name} 支付過路費 ${toll} GPU 給 ${owner.name}`;
  } else if (action === "decline") {
    if (canPay) throw new Error("cannot decline: toll is owed");
    if (canBuy) next.banner = `${p.name} 放棄購買 ${tile.name}`;
  } else {
    throw new Error(`unknown station action: ${action}`);
  }
  return settle(next, config);
}

// ---------- 結算與勝負 ----------

export function settle(state, config) {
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
export function rankPlayers(state) {
  const rows = state.players.map((p) => ({
    ids: [p.id],
    name: p.name,
    gpu: p.gpu,
    stationValue: p.stations.reduce((sum, idx) => sum + (state._board?.tiles[idx]?.price ?? 0), 0),
    correct: p.stats.correct,
  }));
  rows.sort((a, b) => b.gpu - a.gpu || b.stationValue - a.stationValue || b.correct - a.correct);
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

function advanceTurn(state) {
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
export function attachBoard(state, board) {
  const next = clone(state);
  next._board = board;
  next.boardSize = board.tiles.length;
  return next;
}
