// @vitest-environment jsdom
// Vitest：localStorage 存檔 schema 與版本邊界（移植自 prototype/tests/storage）
import { beforeEach, test } from "vitest";
import assert from "node:assert/strict";
import { save, load, clear, saveUndo, loadUndo } from "../lib/storage";
import { createGame, attachBoard } from "../lib/core";
import { config, board, cards } from "../lib/data";
import { snapshotOf } from "../lib/undo";

const state = () =>
  attachBoard(createGame({ players: ["A", "B"], config, board, cards, seed: 42 }), board);

beforeEach(() => localStorage.clear());

test("存檔往返：版本 key、rngSeed、deckState 保留，_board 不進存檔", () => {
  const s = state();
  save(s);
  const raw = localStorage.getItem("monopoly-ai-save-v2");
  assert.ok(raw);
  assert.equal(JSON.parse(raw)._board, undefined);
  const loaded = load();
  assert.equal(loaded.rngSeed, s.rngSeed);
  assert.deepEqual(loaded.deckState, s.deckState);
});

test("欄位缺失（rngSeed 或 deckState）→ 丟棄存檔回到初始狀態", () => {
  const noSeed = structuredClone(state());
  delete noSeed.rngSeed;
  localStorage.setItem("monopoly-ai-save-v2", JSON.stringify(noSeed));
  assert.equal(load(), null);

  const noDeck = structuredClone(state());
  delete noDeck.deckState;
  localStorage.setItem("monopoly-ai-save-v2", JSON.stringify(noDeck));
  assert.equal(load(), null);
});

test("clear() 移除存檔", () => {
  save(state());
  clear();
  assert.equal(load(), null);
});

test("v1 key 不被讀取（只認 v2 新欄位）", () => {
  const old = structuredClone(state());
  delete (old as any).players[0].stats.attempts;
  localStorage.setItem("monopoly-ai-save-v1", JSON.stringify(old));
  assert.equal(load(), null);
});

test("缺新欄位（attempts/boardSize/rerolledThisTurn）→ 丟棄", () => {
  for (const mutate of [
    (s: any) => { delete s.players[0].stats.attempts; },
    (s: any) => { delete s.boardSize; },
    (s: any) => { delete s.rerolledThisTurn; },
    (s: any) => { s.phase = "BOGUS"; },
    (s: any) => { s.players[0].position = 999; },
  ]) {
    const s = structuredClone(state());
    mutate(s);
    localStorage.setItem("monopoly-ai-save-v2", JSON.stringify(s));
    assert.equal(load(config, board.tiles.length), null);
  }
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
  localStorage.setItem("monopoly-ai-save-v2", JSON.stringify(noBank));
  assert.equal(load(config, board.tiles.length), null);

  const wrongBank = structuredClone(state());
  wrongBank.bank += 1;
  localStorage.setItem("monopoly-ai-save-v2", JSON.stringify(wrongBank));
  assert.equal(load(config, board.tiles.length), null);

  const negative = structuredClone(state());
  negative.bank = -1;
  localStorage.setItem("monopoly-ai-save-v2", JSON.stringify(negative));
  assert.equal(load(config, board.tiles.length), null);
});

test("缺 turnSeq 的存檔丟棄（回合身分供撤回封印使用）", () => {
  const noSeq = structuredClone(state());
  delete noSeq.turnSeq;
  localStorage.setItem("monopoly-ai-save-v2", JSON.stringify(noSeq));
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
  assert.equal(localStorage.getItem("monopoly-ai-undo-v2"), null);
});
