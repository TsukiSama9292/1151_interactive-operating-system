// @vitest-environment jsdom
// Vitest：localStorage 存檔 schema 與版本邊界（移植自 prototype/tests/storage）
import { beforeEach, test } from "vitest";
import assert from "node:assert/strict";
import { save, load, clear, saveUndo, loadUndo } from "../lib/storage";
import { createGame, attachBoard } from "../lib/core";
import { config, board, cards, questions } from "../lib/data";
import { snapshotOf } from "../lib/undo";

const state = () =>
  attachBoard(createGame({ players: ["A", "B"], config, board, cards, seed: 42 }), board);

beforeEach(() => localStorage.clear());

test("存檔往返：版本 key、rngSeed、deckState 保留，_board 不進存檔", () => {
  const s = state();
  save(s);
  const raw = localStorage.getItem("monopoly-ai-save-v4");
  assert.ok(raw);
  assert.equal(JSON.parse(raw)._board, undefined);
  const loaded = load();
  assert.equal(loaded.rngSeed, s.rngSeed);
  assert.deepEqual(loaded.deckState, s.deckState);
});

test("欄位缺失（rngSeed 或 deckState）→ 丟棄存檔回到初始狀態", () => {
  const noSeed = structuredClone(state());
  delete noSeed.rngSeed;
  localStorage.setItem("monopoly-ai-save-v4", JSON.stringify(noSeed));
  assert.equal(load(), null);

  const noDeck = structuredClone(state());
  delete noDeck.deckState;
  localStorage.setItem("monopoly-ai-save-v4", JSON.stringify(noDeck));
  assert.equal(load(), null);
});

test("clear() 移除存檔", () => {
  save(state());
  clear();
  assert.equal(load(), null);
});

test("v1／v2／v3 舊 key 不被讀取（只認 v4 新欄位）", () => {
  const old = structuredClone(state());
  delete (old as any).players[0].stats.attempts;
  localStorage.setItem("monopoly-ai-save-v1", JSON.stringify(old));
  localStorage.setItem("monopoly-ai-save-v2", JSON.stringify(old));
  localStorage.setItem("monopoly-ai-save-v3", JSON.stringify(old));
  assert.equal(load(), null);
  // 讀取失敗時順手清掉舊 key，避免日後誤判為可續玩存檔。
  assert.equal(localStorage.getItem("monopoly-ai-save-v1"), null);
  assert.equal(localStorage.getItem("monopoly-ai-save-v2"), null);
  assert.equal(localStorage.getItem("monopoly-ai-save-v3"), null);
});

test("缺新欄位或帶已退場欄位（sharedRisk／choices／crises）→ 丟棄", () => {
  for (const mutate of [
    (s: any) => { delete s.players[0].stats.attempts; },
    (s: any) => { delete s.boardSize; },
    (s: any) => { s.sharedRisk = 0; },
    (s: any) => { s.players[0].stats.choices = []; },
    (s: any) => { s.players[0].stats.crises = { total: 0, success: 0 }; },
    (s: any) => { s.phase = "CRISIS"; },
    (s: any) => { s.phase = "BOGUS"; },
    (s: any) => { s.players[0].position = 999; },
  ]) {
    const s = structuredClone(state());
    mutate(s);
    localStorage.setItem("monopoly-ai-save-v4", JSON.stringify(s));
    assert.equal(load(config, board.tiles.length), null);
  }
});

test("v4 存檔形狀不符或 JSON 損壞時，主存檔與撤回快照一併清除", () => {
  const s = structuredClone(state());
  (s as any).players[0].stats.choices = [];
  saveUndo([snapshotOf(state())]);
  localStorage.setItem("monopoly-ai-save-v4", JSON.stringify(s));
  assert.equal(load(config, board.tiles.length), null);
  assert.equal(localStorage.getItem("monopoly-ai-save-v4"), null);
  assert.equal(localStorage.getItem("monopoly-ai-undo-v4"), null);

  saveUndo([snapshotOf(state())]);
  localStorage.setItem("monopoly-ai-save-v4", "{bad json");
  assert.equal(load(config, board.tiles.length), null);
  assert.equal(localStorage.getItem("monopoly-ai-save-v4"), null);
  assert.equal(localStorage.getItem("monopoly-ai-undo-v4"), null);
});

test("含職業名稱的舊存檔視為不相容而丟棄", () => {
  const base = createGame({ players: ["工程師1", "設計師2"], config, board, cards, seed: 7 });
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
  localStorage.setItem("monopoly-ai-save-v4", JSON.stringify(noBank));
  assert.equal(load(config, board.tiles.length), null);

  const wrongBank = structuredClone(state());
  wrongBank.bank += 1;
  localStorage.setItem("monopoly-ai-save-v4", JSON.stringify(wrongBank));
  assert.equal(load(config, board.tiles.length), null);

  const negative = structuredClone(state());
  negative.bank = -1;
  localStorage.setItem("monopoly-ai-save-v4", JSON.stringify(negative));
  assert.equal(load(config, board.tiles.length), null);
});

test("加碼統計寫入 v4 並原樣讀回；缺欄位或負值丟棄", () => {
  const s = state();
  s.players[0].stats.wagers = { double: 2, correct: 1, wrong: 1 };
  save(s);
  const loaded = load(config, board.tiles.length);
  assert.ok(loaded);
  assert.deepEqual(loaded.players[0].stats.wagers, { double: 2, correct: 1, wrong: 1 });

  const missing = structuredClone(s);
  delete (missing as any).players[0].stats.wagers;
  localStorage.setItem("monopoly-ai-save-v4", JSON.stringify(missing));
  assert.equal(load(config, board.tiles.length), null);

  const negative = structuredClone(s);
  negative.players[0].stats.wagers.wrong = -1;
  localStorage.setItem("monopoly-ai-save-v4", JSON.stringify(negative));
  assert.equal(load(config, board.tiles.length), null);
});

test("缺 turnSeq 的存檔丟棄（回合身分供撤回封印使用）", () => {
  const noSeq = structuredClone(state());
  delete noSeq.turnSeq;
  localStorage.setItem("monopoly-ai-save-v4", JSON.stringify(noSeq));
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
  assert.equal(localStorage.getItem("monopoly-ai-undo-v4"), null);
});

test("CARD 階段的待套用卡進 v4 存檔，重載後仍能套用", () => {
  const s = structuredClone(state());
  s.phase = "CARD";
  s.pending = { kind: "card", card: (cards as any).cards[0], deck: "chance" };
  s.deckState.chance = ["card-meme-02"];
  save(s);

  const loaded = load(config, board.tiles.length);
  assert.equal(loaded.phase, "CARD");
  assert.equal(loaded.pending.card.id, (cards as any).cards[0].id);
  assert.equal(loaded.pending.card.effect.gpu, (cards as any).cards[0].effect.gpu);
  assert.equal(loaded.pending.card.options, undefined);
  assert.ok(loaded.pending.card.explanation.length > 0);
  assert.deepEqual(loaded.deckState.chance, ["card-meme-02"]);
  assert.equal(loaded.players[0].gpu, s.players[0].gpu);
});

test("CARD 存檔不符合固定效果卡契約時一律丟棄", () => {
  const base = () => {
    const s = structuredClone(state());
    s.phase = "CARD";
    s.pending = { kind: "card", card: structuredClone((cards as any).cards[0]), deck: "chance" };
    return s;
  };
  const cases = [
    (s: any) => { s.pending.card.options = [{ id: "A" }]; },
    (s: any) => { s.pending.card.effect = { gpu: 99 }; },
    (s: any) => { s.pending.card.effect = { gpu: 1, risk: 1 }; },
    (s: any) => { s.pending.card.effect = { move: 1 }; },
    (s: any) => { delete s.pending.card.explanation; },
    (s: any) => { s.pending.deck = "fate"; },
    (s: any) => { s.pending.card.status = "reserve"; },
  ];
  for (const mutate of cases) {
    const s = base();
    mutate(s);
    localStorage.setItem("monopoly-ai-save-v4", JSON.stringify(s));
    assert.equal(load(config, board.tiles.length), null);
  }
});

test("v2 撤回快照在主存檔缺失或損壞時一併清除", () => {
  localStorage.setItem("monopoly-ai-undo-v2", JSON.stringify([snapshotOf(state())]));
  assert.equal(load(config, board.tiles.length), null);
  assert.equal(localStorage.getItem("monopoly-ai-undo-v2"), null);

  localStorage.setItem("monopoly-ai-undo-v2", JSON.stringify([snapshotOf(state())]));
  localStorage.setItem("monopoly-ai-save-v4", JSON.stringify({ players: [] }));
  assert.equal(load(config, board.tiles.length), null);
  assert.equal(localStorage.getItem("monopoly-ai-undo-v2"), null);
});

test("帶舊危機／選項統計欄位的存檔丟棄；待處理 kind 必須合法", () => {
  const badLegacy = structuredClone(state());
  badLegacy.players[0].stats.crises = { total: 1, success: 2 };
  localStorage.setItem("monopoly-ai-save-v4", JSON.stringify(badLegacy));
  assert.equal(load(config, board.tiles.length), null);

  const badPending = structuredClone(state());
  badPending.pending = { kind: "mystery" };
  localStorage.setItem("monopoly-ai-save-v4", JSON.stringify(badPending));
  assert.equal(load(config, board.tiles.length), null);

  // 舊版填空 pending 不再可玩：缺四選項／correctOptionId 一律丟棄，不讓面板讀不到 options。
  const oldFill = structuredClone(state());
  oldFill.phase = "QUIZ";
  oldFill.pending = {
    kind: "quiz",
    question: { id: "q-fill-old", kind: "fill", text: "舊填空題 ____", answers: ["答案"] },
  };
  localStorage.setItem("monopoly-ai-save-v4", JSON.stringify(oldFill));
  assert.equal(load(config, board.tiles.length), null);
});

test("QUIZ 階段的待答題、提示與 hintUsed 進 v4 存檔，重載後維持折半", () => {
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
  localStorage.setItem("monopoly-ai-save-v4", JSON.stringify(withoutHint));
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
    localStorage.setItem("monopoly-ai-save-v4", JSON.stringify(s));
    assert.equal(load(config, board.tiles.length), null);
  }
});

test("v3 危機形狀存檔（phase／pending／sharedRisk／危機牌堆）一律丟棄", () => {
  const cases = [
    (s: any) => {
      s.phase = "CRISIS";
      s.pending = { kind: "crisis", crisis: { id: "x" }, triggerCardId: "card-meme-01" };
    },
    (s: any) => { s.sharedRisk = 6; },
    (s: any) => { s.deckState.crisis = []; },
    (s: any) => { s.deckState.crisis = "x0"; },
  ];
  for (const mutate of cases) {
    const s = structuredClone(state());
    mutate(s);
    localStorage.setItem("monopoly-ai-save-v4", JSON.stringify(s));
    assert.equal(load(config, board.tiles.length), null);
  }
});
