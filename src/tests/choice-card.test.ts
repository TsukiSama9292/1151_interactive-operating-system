// Vitest：抉擇卡核心（工單 01）— 以注入的卡片 fixture 驗證行為，不依賴正式卡池。
import { test } from "vitest";
import assert from "node:assert/strict";
import {
  PHASE, createGame, triggerTile, resolveCard, gpuCensus,
} from "../lib/core";
import { config } from "../lib/data";

const board = {
  size: 2,
  tiles: [
    { index: 0, type: "chance", name: "機會" },
    { index: 1, type: "fate", name: "命運" },
  ],
};

const reveal = {
  facts: "已查證的事實。",
  context: "事情發生的脈絡。",
  lesson: "AI 素養的一句話。",
  discussion: "如果是你會怎麼選？",
  sources: [{ name: "來源", url: "https://example.com/source", date: "2023-01-01" }],
};

function card(id: string, deck: "chance" | "fate", status: "active" | "reserve" = "active") {
  return {
    id,
    deck,
    status,
    year: 2023,
    topic: "misinformation",
    title: `標題 ${id}`,
    meme: `迷因 ${id}`,
    scenario: "一句白話情境。",
    imageId: null,
    factLevels: ["verified"],
    options: [
      { id: "A", label: "衝", effect: { gpu: 2, risk: 1 }, outcome: "衝的結果。" },
      { id: "B", label: "穩", effect: { gpu: 0, risk: -1 }, outcome: "穩的結果。" },
    ],
    reveal,
  };
}

const cards = {
  cards: [
    card("c1", "chance"),
    card("c2", "chance"),
    card("c3", "fate"),
    card("c4", "fate"),
    card("r1", "fate", "reserve"),
  ],
};

const crises = {
  crises: [
    {
      id: "x1",
      title: "測試危機",
      scenario: "全桌要一起處理的情境。",
      relatedCardIds: [],
      imageId: null,
      lesson: "一起處理公共風險。",
      options: [
        { id: "A", label: "處理", correct: true, outcome: "化解。" },
        { id: "B", label: "放著", correct: false, outcome: "惡化。" },
        { id: "C", label: "換說法", correct: false, outcome: "還在。" },
      ],
    },
  ],
};

function newGame(seed = 42) {
  return createGame({ players: ["A", "B"], config, board, cards, crises, seed });
}

function atCardTile(state: any, tileIndex = 0) {
  const s = structuredClone(state);
  s.players[s.turnIndex].position = tileIndex;
  s.phase = PHASE.TRIGGER;
  return s;
}

test("抽到機會／命運格：pending 是帶兩個選項的抉擇卡，不是自動效果", () => {
  const s = triggerTile(atCardTile(newGame(), 0), { board, questions: { questions: [] }, cards, config });
  assert.equal(s.phase, PHASE.CARD);
  assert.equal(s.pending.kind, "card");
  assert.equal(s.pending.card.options.length, 2);
  assert.deepEqual(s.pending.card.options.map((o: any) => o.id), ["A", "B"]);
});

test("選項 A：套用 GPU 與共享風險、記錄抉擇、結算換手", () => {
  let s = triggerTile(atCardTile(newGame(), 0), { board, questions: { questions: [] }, cards, config });
  const cardId = s.pending.card.id;
  s = resolveCard(s, { config, optionId: "A" });
  assert.equal(s.phase, PHASE.WAIT_ROLL);
  assert.equal(s.pending, null);
  assert.equal(s.players[0].gpu, config.initialGPU + 2);
  assert.equal(s.sharedRisk, 1);
  assert.deepEqual(s.players[0].stats.choices, [{ cardId, optionId: "A", gpu: 2, risk: 1 }]);
  assert.equal(s.turnIndex, 1);
  assert.equal(gpuCensus(s).total, config.gpuTotal);
});

test("選項 B：可降低風險，風險不會低於 0", () => {
  let s = triggerTile(atCardTile(newGame(), 1), { board, questions: { questions: [] }, cards, config });
  s = resolveCard(s, { config, optionId: "B" });
  assert.equal(s.players[0].gpu, config.initialGPU);
  assert.equal(s.sharedRisk, 0);
  assert.equal(s.players[0].stats.choices[0].optionId, "B");
});

test("風險 clamp 在 0–sharedRiskMax，滿點進入合作危機", () => {
  let s = triggerTile(atCardTile(newGame(), 0), { board, questions: { questions: [] }, cards, config });
  // 從上限前一步套用風險 +2，驗證真的被 clamp 在上限，而不是剛好等於上限。
  s.sharedRisk = config.sharedRiskMax - 1;
  s.pending.card.options[0].effect.risk = 2;
  s = resolveCard(s, { config, optionId: "A", crises });
  assert.equal(s.sharedRisk, config.sharedRiskMax);
  assert.equal(s.phase, PHASE.CRISIS);
  // 統計記錄 clamp 後的實際風險變化（+1），不是請求的 +2。
  assert.equal(s.players[0].stats.choices[0].risk, 1);
});

test("不存在的選項丟例外，且不改狀態", () => {
  const s = triggerTile(atCardTile(newGame(), 0), { board, questions: { questions: [] }, cards, config });
  assert.throws(() => resolveCard(s, { config, optionId: "Z" }), /option/i);
  assert.equal(s.phase, PHASE.CARD);
});

test("非 CARD 階段呼叫 resolveCard 丟非法轉移例外", () => {
  const s = newGame();
  assert.throws(() => resolveCard(s, { config, optionId: "A" }), /illegal transition/);
  assert.throws(
    () => resolveCard({ ...s, phase: PHASE.TRIGGER }, { config, optionId: "A" }),
    /illegal transition/,
  );
});

test("銀行發完時 stats.choices 記錄實得，不記錄請求值", () => {
  let s = triggerTile(atCardTile(newGame(), 0), { board, questions: { questions: [] }, cards, config });
  // 把銀行清空，玩家只會實得 0。
  s.bank = 0;
  s = resolveCard(s, { config, optionId: "A" });
  assert.equal(s.players[0].stats.choices[0].gpu, 0);
  assert.equal(s.players[0].gpu, config.initialGPU);
});

test("牌堆只抽 active，reserve 不進洗牌", () => {
  const s = newGame();
  assert.deepEqual([...s.deckState.chance].sort(), ["c1", "c2"]);
  assert.deepEqual([...s.deckState.fate].sort(), ["c3", "c4"]);
  for (const id of [...s.deckState.chance, ...s.deckState.fate]) {
    assert.notEqual(id, "r1");
  }
});

test("備用卡只改資料 status 就能換進主牌池（同副牌）", () => {
  const swapped = {
    cards: cards.cards.map((c) => {
      if (c.id === "c3") return { ...c, status: "reserve" };
      if (c.id === "r1") return { ...c, status: "active" };
      return c;
    }),
  };
  const s = createGame({ players: ["A", "B"], config, board, cards: swapped, crises, seed: 1 });
  assert.deepEqual([...s.deckState.fate].sort(), ["c4", "r1"]);
  assert.deepEqual([...s.deckState.chance].sort(), ["c1", "c2"]);
});

test("同一局不重複抽卡；抽完才重新洗牌", () => {
  let s = newGame(7);
  const seen: string[] = [];
  for (let i = 0; i < 2; i++) {
    s = triggerTile(atCardTile(s, 0), { board, questions: { questions: [] }, cards, config });
    seen.push(s.pending.card.id);
    s = resolveCard(s, { config, optionId: "B" });
    s.turnIndex = 0;
    s.phase = PHASE.WAIT_ROLL;
  }
  assert.equal(new Set(seen).size, 2);
  assert.equal(s.deckState.chance.length, 0);
  // 第三次抽牌才重新洗回兩張 active。
  s = triggerTile(atCardTile(s, 0), { board, questions: { questions: [] }, cards, config });
  assert.equal(s.deckState.chance.length, 1);
});

test("命運牌同一局不重複抽卡；抽完才重新洗牌", () => {
  let s = newGame(11);
  const seen: string[] = [];
  for (let i = 0; i < 2; i++) {
    s = triggerTile(atCardTile(s, 1), { board, questions: { questions: [] }, cards, config });
    seen.push(s.pending.card.id);
    s = resolveCard(s, { config, optionId: "B" });
    s.turnIndex = 0;
    s.phase = PHASE.WAIT_ROLL;
  }
  assert.equal(new Set(seen).size, 2);
  assert.equal(s.deckState.fate.length, 0);
  // 第三次抽牌才重新洗回兩張 active。
  s = triggerTile(atCardTile(s, 1), { board, questions: { questions: [] }, cards, config });
  assert.equal(s.deckState.fate.length, 1);
});
