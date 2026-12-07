// @vitest-environment jsdom
// Vitest：localStorage 存檔 schema 與版本邊界（移植自 prototype/tests/storage）
import { beforeEach, test } from "vitest";
import assert from "node:assert/strict";
import { save, load, clear } from "../lib/storage";
import { createGame, attachBoard } from "../lib/core";
import { config, board, cards } from "../lib/data";

const state = () =>
  attachBoard(createGame({ players: ["A", "B"], config, board, cards, seed: 42 }), board);

beforeEach(() => localStorage.clear());

test("存檔往返：版本 key、rngSeed、deckState 保留，_board 不進存檔", () => {
  const s = state();
  save(s);
  const raw = localStorage.getItem("monopoly-ai-save-v1");
  assert.ok(raw);
  assert.equal(JSON.parse(raw)._board, undefined);
  const loaded = load();
  assert.equal(loaded.rngSeed, s.rngSeed);
  assert.deepEqual(loaded.deckState, s.deckState);
});

test("欄位缺失（rngSeed 或 deckState）→ 丟棄存檔回到初始狀態", () => {
  const noSeed = structuredClone(state());
  delete noSeed.rngSeed;
  localStorage.setItem("monopoly-ai-save-v1", JSON.stringify(noSeed));
  assert.equal(load(), null);

  const noDeck = structuredClone(state());
  delete noDeck.deckState;
  localStorage.setItem("monopoly-ai-save-v1", JSON.stringify(noDeck));
  assert.equal(load(), null);
});

test("clear() 移除存檔", () => {
  save(state());
  clear();
  assert.equal(load(), null);
});
