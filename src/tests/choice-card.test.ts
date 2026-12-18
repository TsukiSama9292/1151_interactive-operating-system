// Vitest：抉擇卡核心（工單 01＋三選項隨機結果）— 以注入的卡片 fixture 驗證行為，不依賴正式卡池。
import { test } from "vitest";
import assert from "node:assert/strict";
import {
  PHASE, createGame, triggerTile, resolveCard, rollCardOutcome, gpuCensus,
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
      {
        id: "A",
        label: "選項甲",
        outcomes: [
          { weight: 50, effect: { gpu: 2, risk: 1 }, outcome: "甲的結果一。" },
          { weight: 50, effect: { gpu: 1, risk: 0 }, outcome: "甲的結果二。" },
        ],
      },
      {
        id: "B",
        label: "選項乙",
        outcomes: [{ weight: 100, effect: { gpu: 0, risk: -1 }, outcome: "乙降低風險。" }],
      },
      {
        id: "C",
        label: "選項丙",
        outcomes: [{ weight: 100, effect: { gpu: 1, risk: 0 }, outcome: "丙平穩結果。" }],
      },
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

function drawCard(state: any, tileIndex = 0) {
  const next = triggerTile(atCardTile(state, tileIndex), { board, questions: { questions: [] }, cards, config });
  // state.pending.card 指向共享 fixture，先複製避免測試中的強制結果污染其他案例。
  next.pending.card = structuredClone(next.pending.card);
  return next;
}

function forceOutcome(state: any, optionId: string, effect: Record<string, unknown>, outcome = "測試結果。") {
  state.pending.card.options = state.pending.card.options.map((option: any) =>
    option.id === optionId
      ? { ...option, outcomes: [{ weight: 100, effect, outcome }] }
      : option
  );
  return state;
}

test("抽到機會／命運格：pending 是帶三個選項的抉擇卡，不是自動效果", () => {
  const s = drawCard(newGame(), 0);
  assert.equal(s.phase, PHASE.CARD);
  assert.equal(s.pending.kind, "card");
  assert.equal(s.pending.card.options.length, 3);
  assert.deepEqual(s.pending.card.options.map((o: any) => o.id), ["A", "B", "C"]);
});

test("選項 A：依預告的隨機結果套用 GPU 與共享風險、記錄抉擇、結算換手", () => {
  let s = drawCard(newGame(), 0);
  const cardId = s.pending.card.id;
  const preview = rollCardOutcome(s, "A");
  const rngBefore = s.rngIndex;
  s = resolveCard(s, { config, optionId: "A" });
  assert.equal(s.phase, PHASE.WAIT_ROLL);
  assert.equal(s.pending, null);
  assert.equal(s.rngIndex, rngBefore + 1, "每次抉擇恰好抽一次隨機結果");
  assert.equal(s.players[0].gpu, config.initialGPU + (preview.effect.gpu ?? 0));
  assert.equal(s.sharedRisk, preview.effect.risk ?? 0);
  assert.deepEqual(s.players[0].stats.choices, [{
    cardId,
    optionId: "A",
    gpu: preview.effect.gpu ?? 0,
    risk: preview.effect.risk ?? 0,
  }]);
  assert.ok(s.log.some((line: string) => line.includes(preview.outcome)));
  assert.equal(s.turnIndex, 1);
  assert.equal(gpuCensus(s).total, config.gpuTotal);
});

test("rollCardOutcome 不推進遊戲狀態，且與 resolveCard 抽到同一結果", () => {
  const s = drawCard(newGame(8), 0);
  const before = structuredClone(s);
  const preview = rollCardOutcome(s, "A");
  assert.deepEqual(s, before, "預覽不得改動 rngIndex 或其他狀態");
  const done = resolveCard(s, { config, optionId: "A" });
  assert.equal(done.rngIndex, before.rngIndex + 1);
  assert.equal(done.players[0].gpu, config.initialGPU + (preview.effect.gpu ?? 0));
  assert.equal(done.sharedRisk, preview.effect.risk ?? 0);
  assert.ok(done.log.some((line: string) => line.includes(preview.outcome)));
});

test("同種子可重現、不同 RNG 進度會隨機抽到不同結果", () => {
  const first = rollCardOutcome(drawCard(newGame(99), 0), "A");
  const second = rollCardOutcome(drawCard(newGame(99), 0), "A");
  assert.deepEqual(first, second);

  const base = drawCard(newGame(42), 0);
  const indices = new Set<number>();
  for (let rngIndex = 0; rngIndex < 30; rngIndex++) {
    const s = structuredClone(base);
    s.rngIndex = rngIndex;
    indices.add(rollCardOutcome(s, "A").outcomeIndex);
  }
  assert.deepEqual([...indices].sort(), [0, 1], "50／50 權重在不同 RNG 狀態下應抽到兩種結果");
});

test("選項 B：可降低風險，風險不會低於 0", () => {
  let s = drawCard(newGame(), 1);
  s = resolveCard(s, { config, optionId: "B" });
  assert.equal(s.players[0].gpu, config.initialGPU);
  assert.equal(s.sharedRisk, 0);
  assert.equal(s.players[0].stats.choices[0].optionId, "B");
});

test("零效果結果：仍正常結算、記錄 0 效果與結果文字", () => {
  let s = drawCard(newGame(), 0);
  forceOutcome(s, "C", {}, "這次沒有任何效果。");
  s = resolveCard(s, { config, optionId: "C" });
  assert.equal(s.players[0].gpu, config.initialGPU);
  assert.equal(s.sharedRisk, 0);
  assert.deepEqual(s.players[0].stats.choices[0], {
    cardId: s.players[0].stats.choices[0].cardId,
    optionId: "C",
    gpu: 0,
    risk: 0,
  });
  assert.ok(s.log.some((line: string) => line.includes("這次沒有任何效果。")));
});

test("風險 clamp 在 0–sharedRiskMax，滿點進入合作危機", () => {
  let s = drawCard(newGame(), 0);
  // 從上限前一步套用風險 +2，驗證真的被 clamp 在上限，而不是剛好等於上限。
  s.sharedRisk = config.sharedRiskMax - 1;
  forceOutcome(s, "A", { risk: 2 });
  s = resolveCard(s, { config, optionId: "A", crises });
  assert.equal(s.sharedRisk, config.sharedRiskMax);
  assert.equal(s.phase, PHASE.CRISIS);
  // 統計記錄 clamp 後的實際風險變化（+1），不是請求的 +2。
  assert.equal(s.players[0].stats.choices[0].risk, 1);
});

test("不存在的選項丟例外，且不改狀態；預覽也不存在選項丟例外", () => {
  const s = drawCard(newGame(), 0);
  assert.throws(() => resolveCard(s, { config, optionId: "Z" }), /option/i);
  assert.throws(() => rollCardOutcome(s, "Z"), /option/i);
  assert.equal(s.phase, PHASE.CARD);
});

test("缺少 outcomes 或權重不合法時丟例外", () => {
  const empty = drawCard(newGame(), 0);
  empty.pending.card.options[0].outcomes = [];
  assert.throws(() => rollCardOutcome(empty, "A"), /outcomes/i);
  assert.throws(() => resolveCard(empty, { config, optionId: "A" }), /outcomes/i);

  const badWeight = drawCard(newGame(), 0);
  badWeight.pending.card.options[0].outcomes[0].weight = 0;
  assert.throws(() => rollCardOutcome(badWeight, "A"), /weight/i);
  assert.throws(() => resolveCard(badWeight, { config, optionId: "A" }), /weight/i);
});

test("非 CARD 階段呼叫 resolveCard／rollCardOutcome 丟非法轉移例外", () => {
  const s = newGame();
  assert.throws(() => resolveCard(s, { config, optionId: "A" }), /illegal transition/);
  assert.throws(() => rollCardOutcome(s, "A"), /illegal transition/);
  assert.throws(
    () => resolveCard({ ...s, phase: PHASE.TRIGGER }, { config, optionId: "A" }),
    /illegal transition/,
  );
});

test("銀行發完時 stats.choices 記錄實得，不記錄請求值", () => {
  let s = drawCard(newGame(), 0);
  // 把銀行清空，玩家只會實得 0。
  s.bank = 0;
  forceOutcome(s, "A", { gpu: 2, risk: 1 });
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
    s = drawCard(s, 0);
    seen.push(s.pending.card.id);
    s = resolveCard(s, { config, optionId: "B" });
    s.turnIndex = 0;
    s.phase = PHASE.WAIT_ROLL;
  }
  assert.equal(new Set(seen).size, 2);
  assert.equal(s.deckState.chance.length, 0);
  // 第三次抽牌才重新洗回兩張 active。
  s = drawCard(s, 0);
  assert.equal(s.deckState.chance.length, 1);
});

test("命運牌同一局不重複抽卡；抽完才重新洗牌", () => {
  let s = newGame(11);
  const seen: string[] = [];
  for (let i = 0; i < 2; i++) {
    s = drawCard(s, 1);
    seen.push(s.pending.card.id);
    s = resolveCard(s, { config, optionId: "B" });
    s.turnIndex = 0;
    s.phase = PHASE.WAIT_ROLL;
  }
  assert.equal(new Set(seen).size, 2);
  assert.equal(s.deckState.fate.length, 0);
  // 第三次抽牌才重新洗回兩張 active。
  s = drawCard(s, 1);
  assert.equal(s.deckState.fate.length, 1);
});
