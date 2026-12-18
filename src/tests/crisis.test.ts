// Vitest：共享 AI 風險與合作危機（工單 04）— 以注入的卡片與危機 fixture 驗證核心行為。
import { test } from "vitest";
import assert from "node:assert/strict";
import {
  PHASE, createGame, triggerTile, resolveCard, resolveCrisis, rollDice, settle, gpuCensus,
} from "../lib/core";
import { config } from "../lib/data";

const board = {
  size: 2,
  tiles: [
    { index: 0, type: "chance", name: "機會" },
    { index: 1, type: "fate", name: "命運" },
  ],
};

const eventBoard = {
  size: 1,
  tiles: [{ index: 0, type: "event", name: "算力補給", effect: { gpu: 2 } }],
};

const reveal = {
  facts: "已查證的事實。",
  context: "事情發生的脈絡。",
  lesson: "AI 素養的一句話。",
  discussion: "如果是你會怎麼選？",
  sources: [{ name: "來源", url: "https://example.com/source", date: "2023-01-01" }],
};

function card(id: string, gpuA = 2, riskA = 1) {
  return {
    id,
    deck: "chance",
    status: "active",
    year: 2023,
    topic: "misinformation",
    title: `標題 ${id}`,
    meme: `迷因 ${id}`,
    scenario: "一句白話情境。",
    imageId: null,
    factLevels: ["verified"],
    options: [
      { id: "A", label: "衝", outcomes: [{ weight: 100, effect: { gpu: gpuA, risk: riskA }, outcome: "衝的結果。" }] },
      { id: "B", label: "穩", outcomes: [{ weight: 100, effect: { gpu: 0, risk: -1 }, outcome: "穩的結果。" }] },
      { id: "C", label: "中", outcomes: [{ weight: 100, effect: { gpu: 1, risk: 0 }, outcome: "中的結果。" }] },
    ],
    reveal,
  };
}

function crisis(id: string) {
  return {
    id,
    title: `危機 ${id}`,
    scenario: "全桌要一起處理的情境。",
    relatedCardIds: [],
    imageId: null,
    lesson: "一起處理公共風險。",
    options: [
      { id: "A", label: "放著不管", correct: false, outcome: "事情惡化。" },
      { id: "B", label: "停下來處理", correct: true, outcome: "危機化解。" },
      { id: "C", label: "換個說法", correct: false, outcome: "風險還在。" },
    ],
  };
}

const cards = { cards: [card("c1"), card("c2"), card("c3"), card("c4")] };
const riskyCards = { cards: [card("r1", -1, 2), card("r2", -1, 2)] };
const crises = { crises: Array.from({ length: 6 }, (_, i) => crisis(`x${i + 1}`)) };

function newGame({ cards: deck = cards, seed = 42 } = {}) {
  return createGame({ players: ["A", "B", "C"], config, board, cards: deck, crises, seed });
}

function atCard(state: any) {
  const s = structuredClone(state);
  s.players[s.turnIndex].position = 0;
  s.phase = PHASE.TRIGGER;
  return s;
}

// 將風險推到門檻前一步，抽機會卡後選冒險選項，回傳進入 CRISIS 的狀態。
function enterCrisis(state: any, deck = cards) {
  const s = atCard(state);
  s.sharedRisk = config.sharedRiskMax - 1;
  const drawn = triggerTile(s, { board, questions: { questions: [] }, cards: deck, config });
  return resolveCard(drawn, { config, optionId: "A", crises });
}

test("建局：共享風險從 0 開始，危機牌堆納入 6 個情境且不重複", () => {
  const s = newGame();
  assert.equal(s.sharedRisk, 0);
  assert.deepEqual(s.deckState.crisis.slice().sort(), crises.crises.map((c) => c.id).sort());
  assert.equal(new Set(s.deckState.crisis).size, 6);
});

test("風險未滿 6：正常結算換手，不進入危機", () => {
  let s = atCard(newGame());
  s.sharedRisk = config.sharedRiskMax - 2;
  s = triggerTile(s, { board, questions: { questions: [] }, cards, config });
  s = resolveCard(s, { config, optionId: "A", crises });
  assert.equal(s.phase, PHASE.WAIT_ROLL);
  assert.equal(s.sharedRisk, config.sharedRiskMax - 1);
  assert.equal(s.pending, null);
  assert.equal(s.turnIndex, 1);
});

test("風險滿 6：先套用卡片 GPU，再進入 CRISIS，當前玩家不換手", () => {
  const s = enterCrisis(newGame());
  assert.equal(s.phase, PHASE.CRISIS);
  assert.equal(s.turnIndex, 0);
  assert.equal(s.sharedRisk, config.sharedRiskMax);
  assert.equal(s.pending.kind, "crisis");
  assert.equal(s.pending.triggerCardId, "c1");
  assert.equal(s.players[0].gpu, config.initialGPU + 2);
  assert.match(s.banner ?? "", /合作危機/);
});

test("風險破表仍 clamp 在 sharedRiskMax", () => {
  let s = atCard(newGame());
  s.sharedRisk = config.sharedRiskMax - 1;
  s = triggerTile(s, { board, questions: { questions: [] }, cards, config });
  s = resolveCard(s, { config, optionId: "A", crises });
  assert.equal(s.sharedRisk, config.sharedRiskMax);
});

test("事件格不改變共享風險", () => {
  const s = createGame({ players: ["A", "B"], config, board: eventBoard, cards, crises, seed: 42 });
  s.sharedRisk = 2;
  s.phase = PHASE.TRIGGER;
  const next = triggerTile(s, { board: eventBoard, questions: { questions: [] }, cards, config });
  assert.equal(next.sharedRisk, 2);
  assert.equal(next.players[0].gpu, config.initialGPU + 2);
});

test("危機成功：風險歸零、全桌 +1 GPU（銀行撥付）、統計與事件紀錄都更新", () => {
  const s = enterCrisis(newGame());
  const next = resolveCrisis(s, { config, optionId: "B" });
  assert.equal(next.phase, PHASE.WAIT_ROLL);
  assert.equal(next.pending, null);
  assert.equal(next.turnIndex, 1);
  assert.equal(next.sharedRisk, 0);
  assert.deepEqual(next.players.map((p: any) => p.gpu), [6, 4, 4]);
  assert.equal(next.bank, config.gpuTotal - 14);
  for (const p of next.players) {
    assert.deepEqual(p.stats.crises, { total: 1, success: 1 });
  }
  assert.ok(next.log.some((line: string) => line.includes(s.pending.crisis.title)));
  // 結果與解析都要進 aria-live 橫幅（面板送出後由 Game 的 role=status 朗讀）。
  assert.ok(next.banner.includes("危機化解。"));
  assert.ok(next.banner.includes(s.pending.crisis.lesson));
  assert.equal(gpuCensus(next).total, config.gpuTotal);
});

test("危機成功但銀行不足：只撥剩餘，未拿到的不會憑空增生", () => {
  const s = enterCrisis(newGame());
  // 把銀行多數額度轉到最後一位玩家，維持「玩家總和＋銀行＝30」的不變式。
  s.players[s.players.length - 1].gpu += s.bank - 1;
  s.bank = 1;
  const before = s.players.map((p: any) => p.gpu);
  const next = resolveCrisis(s, { config, optionId: "B" });
  assert.equal(next.bank, 0);
  assert.deepEqual(next.players.map((p: any) => p.gpu), [before[0] + 1, before[1], before[2]]);
  assert.ok(next.log.some((line: string) => line.includes("銀行 GPU 已發完")));
});

test("危機失敗：風險降為 crisisFailureRisk、全桌各繳 1 GPU、統計記錄失敗", () => {
  const s = enterCrisis(newGame());
  const next = resolveCrisis(s, { config, optionId: "A" });
  assert.equal(next.phase, PHASE.WAIT_ROLL);
  assert.equal(next.turnIndex, 1);
  assert.equal(next.sharedRisk, config.crisisFailureRisk);
  assert.deepEqual(next.players.map((p: any) => p.gpu), [4, 2, 2]);
  assert.equal(next.bank, config.gpuTotal - 8);
  for (const p of next.players) {
    assert.deepEqual(p.stats.crises, { total: 1, success: 0 });
  }
  assert.match(next.banner ?? "", /失敗/);
  assert.ok(next.banner.includes("事情惡化。"));
  assert.ok(next.banner.includes(s.pending.crisis.lesson));
  assert.ok(next.log.some((line: string) => line.includes("合作危機") && line.includes("失敗")));
  assert.ok(next.log.some((line: string) => line.includes("解析：")));
  assert.equal(gpuCensus(next).total, config.gpuTotal);
});

test("危機失敗造成任一玩家破產：立即 GAME_OVER，不換手", () => {
  const s = enterCrisis(newGame());
  s.players[1].gpu = 1;
  s.bank += 2; // 維持 玩家總和 + 銀行 = 30 的不變式
  const next = resolveCrisis(s, { config, optionId: "A" });
  assert.equal(next.phase, PHASE.OVER);
  assert.equal(next.pending, null);
  assert.equal(next.players[1].gpu, 0);
  // GPU 4／2／0：玩家 0 單獨獲勝，不與其他人並列。
  assert.deepEqual(next.winnerIds, [next.players[0].id]);
  assert.equal(next.turnIndex, 0);
});

test("卡片效果先讓玩家破產時，破產優先於合作危機", () => {
  let s = createGame({ players: ["A", "B", "C"], config, board, cards: riskyCards, crises, seed: 5 });
  s = atCard(s);
  s.sharedRisk = config.sharedRiskMax - 1;
  s.players[s.turnIndex].gpu = 1;
  s.bank += 2; // 維持不變式
  s = triggerTile(s, { board, questions: { questions: [] }, cards: riskyCards, config });
  const next = resolveCard(s, { config, optionId: "A", crises });
  assert.equal(next.phase, PHASE.OVER);
  assert.equal(next.pending, null);
  assert.equal(next.players[next.turnIndex].gpu, 0);
});

test("危機中不能擲骰、抽卡或觸發格位；非危機階段不能結算危機", () => {
  const s = enterCrisis(newGame());
  assert.throws(() => rollDice(s, config), /illegal transition/);
  assert.throws(() => resolveCard(s, { config, optionId: "A", crises }), /illegal transition/);
  assert.throws(() => triggerTile(s, { board, questions: { questions: [] }, cards, config }), /illegal transition/);
  assert.throws(() => resolveCrisis(newGame(), { config, optionId: "B" }), /illegal transition/);
  assert.throws(() => resolveCrisis(s, { config, optionId: "Z" }), /option/i);
  // 危機不能靠 settle 直接換手繞過（必須經 resolveCrisis 結算）。
  assert.throws(() => settle(s, config), /illegal transition/);
});

test("同一局危機不重複，6 個用完才重新洗牌", () => {
  let s = newGame({ seed: 9 });
  const seen: string[] = [];
  for (let i = 0; i < 7; i++) {
    s.phase = PHASE.TRIGGER;
    s.players[s.turnIndex].position = 0;
    s.sharedRisk = config.sharedRiskMax - 1;
    const drawn = triggerTile(s, { board, questions: { questions: [] }, cards, config });
    const inCrisis = resolveCard(drawn, { config, optionId: "A", crises });
    seen.push(inCrisis.pending.crisis.id);
    s = resolveCrisis(inCrisis, { config, optionId: "B" });
  }
  assert.equal(new Set(seen.slice(0, 6)).size, 6);
  assert.ok(seen.slice(0, 6).includes(seen[6]));
});
