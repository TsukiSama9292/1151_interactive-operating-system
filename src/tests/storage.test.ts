// @vitest-environment jsdom
// Vitest：localStorage 存檔 schema 與版本邊界（移植自 prototype/tests/storage）
import { beforeEach, test } from "vitest";
import assert from "node:assert/strict";
import { save, load, clear, saveUndo, loadUndo } from "../lib/storage";
import { createGame, attachBoard } from "../lib/core";
import { config, board, cards, crises, questions } from "../lib/data";
import { snapshotOf } from "../lib/undo";

const state = () =>
  attachBoard(createGame({ players: ["A", "B"], config, board, cards, crises, seed: 42 }), board);

beforeEach(() => localStorage.clear());

test("存檔往返：版本 key、rngSeed、deckState 保留，_board 不進存檔", () => {
  const s = state();
  save(s);
  const raw = localStorage.getItem("monopoly-ai-save-v3");
  assert.ok(raw);
  assert.equal(JSON.parse(raw)._board, undefined);
  const loaded = load();
  assert.equal(loaded.rngSeed, s.rngSeed);
  assert.deepEqual(loaded.deckState, s.deckState);
});

test("欄位缺失（rngSeed 或 deckState）→ 丟棄存檔回到初始狀態", () => {
  const noSeed = structuredClone(state());
  delete noSeed.rngSeed;
  localStorage.setItem("monopoly-ai-save-v3", JSON.stringify(noSeed));
  assert.equal(load(), null);

  const noDeck = structuredClone(state());
  delete noDeck.deckState;
  localStorage.setItem("monopoly-ai-save-v3", JSON.stringify(noDeck));
  assert.equal(load(), null);
});

test("clear() 移除存檔", () => {
  save(state());
  clear();
  assert.equal(load(), null);
});

test("v1／v2 舊 key 不被讀取（只認 v3 新欄位）", () => {
  const old = structuredClone(state());
  delete (old as any).players[0].stats.attempts;
  localStorage.setItem("monopoly-ai-save-v1", JSON.stringify(old));
  localStorage.setItem("monopoly-ai-save-v2", JSON.stringify(old));
  assert.equal(load(), null);
  // 讀取失敗時順手清掉舊 key，避免日後誤判為可續玩存檔。
  assert.equal(localStorage.getItem("monopoly-ai-save-v1"), null);
  assert.equal(localStorage.getItem("monopoly-ai-save-v2"), null);
});

test("缺新欄位（attempts／boardSize／sharedRisk／choices）→ 丟棄", () => {
  for (const mutate of [
    (s: any) => { delete s.players[0].stats.attempts; },
    (s: any) => { delete s.players[0].stats.choices; },
    (s: any) => { delete s.boardSize; },
    (s: any) => { delete s.sharedRisk; },
    (s: any) => { s.sharedRisk = config.sharedRiskMax + 1; },
    (s: any) => { s.phase = "BOGUS"; },
    (s: any) => { s.players[0].position = 999; },
  ]) {
    const s = structuredClone(state());
    mutate(s);
    localStorage.setItem("monopoly-ai-save-v3", JSON.stringify(s));
    assert.equal(load(config, board.tiles.length), null);
  }
});

test("含職業名稱的舊存檔視為不相容而丟棄", () => {
  const base = createGame({ players: ["工程師1", "設計師2"], config, board, cards, crises, seed: 7 });
  save(base);
  assert.equal(load(config, board.tiles.length), null);
});

test("銀行餘額進存檔並通過驗證", () => {
  const s = state();
  save(s);
  const loaded = load(config, board.tiles.length);
  assert.ok(loaded);
  assert.equal(loaded.bank, s.bank);
  assert.equal(
    loaded.players.reduce((sum: number, p: any) => sum + p.gpu, 0) + loaded.bank,
    config.gpuTotal
  );
});

test("缺 bank 的舊存檔丟棄；bank 與玩家總和不等於 30 也丟棄", () => {
  const noBank = structuredClone(state());
  delete noBank.bank;
  localStorage.setItem("monopoly-ai-save-v3", JSON.stringify(noBank));
  assert.equal(load(config, board.tiles.length), null);

  const wrongBank = structuredClone(state());
  wrongBank.bank += 1;
  localStorage.setItem("monopoly-ai-save-v3", JSON.stringify(wrongBank));
  assert.equal(load(config, board.tiles.length), null);

  const negative = structuredClone(state());
  negative.bank = -1;
  localStorage.setItem("monopoly-ai-save-v3", JSON.stringify(negative));
  assert.equal(load(config, board.tiles.length), null);
});

test("加碼統計寫入 v3 並原樣讀回；缺欄位或負值丟棄", () => {
  const s = state();
  s.players[0].stats.wagers = { double: 2, correct: 1, wrong: 1 };
  save(s);
  const loaded = load(config, board.tiles.length);
  assert.ok(loaded);
  assert.deepEqual(loaded.players[0].stats.wagers, { double: 2, correct: 1, wrong: 1 });

  const missing = structuredClone(s);
  delete (missing as any).players[0].stats.wagers;
  localStorage.setItem("monopoly-ai-save-v3", JSON.stringify(missing));
  assert.equal(load(config, board.tiles.length), null);

  const negative = structuredClone(s);
  negative.players[0].stats.wagers.wrong = -1;
  localStorage.setItem("monopoly-ai-save-v3", JSON.stringify(negative));
  assert.equal(load(config, board.tiles.length), null);
});

test("缺 turnSeq 的存檔丟棄（回合身分供撤回封印使用）", () => {
  const noSeq = structuredClone(state());
  delete noSeq.turnSeq;
  localStorage.setItem("monopoly-ai-save-v3", JSON.stringify(noSeq));
  assert.equal(load(config, board.tiles.length), null);
});

test("撤回快照存檔往返、上限與損壞條目過濾", () => {
  const base = state();
  const stack = [snapshotOf({ ...base, rngIndex: 1 }), snapshotOf({ ...base, rngIndex: 2 })];
  saveUndo(stack);
  const loaded = loadUndo(config, board.tiles.length);
  assert.equal(loaded.length, 2);
  assert.deepEqual(loaded, stack);

  const many = Array.from({ length: config.undoDepth + 3 }, (_, i) =>
    snapshotOf({ ...base, rngIndex: i })
  );
  saveUndo(many);
  const capped = loadUndo(config, board.tiles.length);
  assert.equal(capped.length, config.undoDepth);
  assert.equal(capped[capped.length - 1].rngIndex, config.undoDepth + 2);

  saveUndo([{ bogus: true } as any, ...stack]);
  const filtered = loadUndo(config, board.tiles.length);
  assert.equal(filtered.length, 2);
});

test("clear() 同時移除撤回快照", () => {
  saveUndo([snapshotOf(state())]);
  clear();
  assert.equal(loadUndo(config, board.tiles.length).length, 0);
  assert.equal(localStorage.getItem("monopoly-ai-undo-v3"), null);
});

test("CARD 階段的待選卡進 v3 存檔，重載後仍能繼續選擇", () => {
  const s = structuredClone(state());
  s.phase = "CARD";
  s.pending = { kind: "card", card: (cards as any).cards[0], deck: "chance" };
  s.deckState.chance = ["card-23-02"];
  save(s);

  const loaded = load(config, board.tiles.length);
  assert.equal(loaded.phase, "CARD");
  assert.equal(loaded.pending.card.id, (cards as any).cards[0].id);
  assert.deepEqual(loaded.pending.card.options.map((o: any) => o.id), ["A", "B", "C"]);
  assert.equal(loaded.pending.card.options[0].outcomes.length, 3);
  assert.deepEqual(loaded.deckState.chance, ["card-23-02"]);
  assert.equal(loaded.players[0].gpu, s.players[0].gpu);
});

test("CARD 存檔的舊兩選項或非法隨機結果 schema 一律丟棄", () => {
  const base = () => {
    const s = structuredClone(state());
    s.phase = "CARD";
    s.pending = { kind: "card", card: structuredClone((cards as any).cards[0]), deck: "chance" };
    return s;
  };
  const cases = [
    (s: any) => { s.pending.card.options = s.pending.card.options.slice(0, 2); },
    (s: any) => { delete s.pending.card.options[0].outcomes; },
    (s: any) => { s.pending.card.options[0].outcomes[0].weight = 0; },
    (s: any) => { s.pending.card.options[0].outcomes[0].effect = { gpu: 99 }; },
    (s: any) => { s.pending.card.options[0].outcomes[0].effect = { move: 1 }; },
    (s: any) => { s.pending.card.options[0].outcomes[0].outcome = " "; },
  ];
  for (const mutate of cases) {
    const s = base();
    mutate(s);
    localStorage.setItem("monopoly-ai-save-v3", JSON.stringify(s));
    assert.equal(load(config, board.tiles.length), null);
  }
});

test("v2 撤回快照在主存檔缺失或損壞時一併清除", () => {
  localStorage.setItem("monopoly-ai-undo-v2", JSON.stringify([snapshotOf(state())]));
  assert.equal(load(config, board.tiles.length), null);
  assert.equal(localStorage.getItem("monopoly-ai-undo-v2"), null);

  localStorage.setItem("monopoly-ai-undo-v2", JSON.stringify([snapshotOf(state())]));
  localStorage.setItem("monopoly-ai-save-v3", JSON.stringify({ players: [] }));
  assert.equal(load(config, board.tiles.length), null);
  assert.equal(localStorage.getItem("monopoly-ai-undo-v2"), null);
});

test("crises.success 不得大於 total；待處理卡 kind 必須合法", () => {
  const badCrisis = structuredClone(state());
  badCrisis.players[0].stats.crises = { total: 1, success: 2 };
  localStorage.setItem("monopoly-ai-save-v3", JSON.stringify(badCrisis));
  assert.equal(load(config, board.tiles.length), null);

  const badPending = structuredClone(state());
  badPending.pending = { kind: "mystery" };
  localStorage.setItem("monopoly-ai-save-v3", JSON.stringify(badPending));
  assert.equal(load(config, board.tiles.length), null);

  // 舊版填空 pending 不再可玩：缺四選項／correctOptionId 一律丟棄，不讓面板讀不到 options。
  const oldFill = structuredClone(state());
  oldFill.phase = "QUIZ";
  oldFill.pending = {
    kind: "quiz",
    question: { id: "q-fill-old", kind: "fill", text: "舊填空題 ____", answers: ["答案"] },
  };
  localStorage.setItem("monopoly-ai-save-v3", JSON.stringify(oldFill));
  assert.equal(load(config, board.tiles.length), null);
});

test("QUIZ 階段的待答題、提示與 hintUsed 進 v3 存檔，重載後維持折半", () => {
  const question = structuredClone((questions as any).questions[0]);
  const s = structuredClone(state());
  s.phase = "QUIZ";
  s.pending = { kind: "quiz", question, tileIndex: 1, hintUsed: true };
  save(s);

  const loaded = load(config, board.tiles.length);
  assert.ok(loaded);
  assert.equal(loaded.phase, "QUIZ");
  assert.equal(loaded.pending.kind, "quiz");
  assert.equal(loaded.pending.question.id, question.id);
  assert.equal(loaded.pending.question.hint, question.hint);
  assert.equal(loaded.pending.question.videoId, question.videoId);
  assert.equal(loaded.pending.hintUsed, true);

  // 舊版進行中的選擇題存檔沒有 hintUsed，仍可續玩（提示未使用）。
  const withoutHint = structuredClone(s);
  delete withoutHint.pending.hintUsed;
  localStorage.setItem("monopoly-ai-save-v3", JSON.stringify(withoutHint));
  const legacy = load(config, board.tiles.length);
  assert.ok(legacy);
  assert.equal(legacy.pending.hintUsed, undefined);
});

test("QUIZ 存檔缺提示／影片 id 或 hintUsed 型別錯誤時丟棄", () => {
  const make = () => {
    const s = structuredClone(state());
    s.phase = "QUIZ";
    s.pending = {
      kind: "quiz",
      question: structuredClone((questions as any).questions[0]),
      hintUsed: true,
    };
    return s;
  };
  const cases = [
    (s: any) => { delete s.pending.question.hint; },
    (s: any) => { s.pending.question.hint = "   "; },
    (s: any) => { delete s.pending.question.videoId; },
    (s: any) => { s.pending.question.videoId = ""; },
    (s: any) => { s.pending.question.options = s.pending.question.options.slice(0, 3); },
    (s: any) => { s.pending.hintUsed = "yes"; },
    (s: any) => { s.pending.hintUsed = 1; },
  ];
  for (const mutate of cases) {
    const s = make();
    mutate(s);
    localStorage.setItem("monopoly-ai-save-v3", JSON.stringify(s));
    assert.equal(load(config, board.tiles.length), null);
  }
});

test("CRISIS 階段與待處理危機進 v3 存檔，重載後回到同一個危機", () => {
  const s = structuredClone(state());
  const scenario = (crises as any).crises[0];
  s.phase = "CRISIS";
  s.pending = { kind: "crisis", crisis: scenario, triggerCardId: "card-23-01" };
  s.sharedRisk = config.sharedRiskMax;
  save(s);

  const loaded = load(config, board.tiles.length);
  assert.equal(loaded.phase, "CRISIS");
  assert.equal(loaded.pending.crisis.id, scenario.id);
  assert.equal(loaded.pending.crisis.options.length, 3);
  assert.equal(loaded.pending.triggerCardId, "card-23-01");
  assert.equal(loaded.sharedRisk, config.sharedRiskMax);
});

test("危機存檔的 phase／pending／風險／正確選項不合法時丟棄", () => {
  const base = structuredClone(state());
  const scenario = (crises as any).crises[0];
  const make = () => ({
    ...structuredClone(base),
    phase: "CRISIS",
    sharedRisk: config.sharedRiskMax,
    pending: { kind: "crisis", crisis: structuredClone(scenario), triggerCardId: "card-23-01" },
  });
  const mutations = [
    (s: any) => { s.pending = null; },
    (s: any) => { s.phase = "WAIT_ROLL"; },
    (s: any) => { s.sharedRisk = config.sharedRiskMax - 1; },
    (s: any) => { s.pending.crisis.options.forEach((o: any) => { o.correct = false; }); },
    (s: any) => { s.pending.crisis.options[0].correct = true; s.pending.crisis.options[1].correct = true; },
    (s: any) => { delete s.pending.triggerCardId; },
    (s: any) => { s.pending.crisis.title = ""; },
  ];
  for (const mutate of mutations) {
    const s = make();
    mutate(s);
    localStorage.setItem("monopoly-ai-save-v3", JSON.stringify(s));
    assert.equal(load(config, board.tiles.length), null);
  }
});

test("危機牌堆缺失或格式錯誤的存檔丟棄", () => {
  for (const mutate of [
    (s: any) => { delete s.deckState.crisis; },
    (s: any) => { s.deckState.crisis = "x0"; },
  ]) {
    const s = structuredClone(state());
    mutate(s);
    localStorage.setItem("monopoly-ai-save-v3", JSON.stringify(s));
    assert.equal(load(config, board.tiles.length), null);
  }
});
