// Vitest：Demo 名人公仔載入流程 — 成功替換、缺檔降級、場景銷毀後釋放。
import { test } from "vitest";
import assert from "node:assert/strict";
import { Object3D } from "three";
import { arCharacterFor } from "../lib/ar-characters";
import { loadCharacterInto, type CharacterLoadHooks } from "../lib/ar-character-loader";

const CHARACTER = arCharacterFor(0)!;
const URL = "/assets/models/ar-characters/jensen_huang.glb";

function makeFixture(options: { reject?: boolean; disposed?: boolean } = {}) {
  const explorer = new Object3D();
  const group = new Object3D();
  group.add(explorer);
  const badge = new Object3D();
  badge.position.y = 0.98;
  group.add(badge);
  const loaded = new Object3D();
  const calls = {
    normalize: [] as number[],
    shadows: 0,
    tracked: 0,
    disposed: [] as Object3D[],
  };
  const hooks: CharacterLoadHooks = {
    loadAsync: async (url) => {
      assert.equal(url, URL);
      if (options.reject) throw new Error("404");
      return { scene: loaded };
    },
    isDisposed: () => options.disposed ?? false,
    dispose: (root) => { calls.disposed.push(root); },
    normalize: (_root, fit) => { calls.normalize.push(fit); },
    enableShadows: () => { calls.shadows += 1; },
    track: () => { calls.tracked += 1; },
    seatY: 0.02,
    badgeGap: 0.14,
  };
  return { explorer, group, badge, loaded, calls, hooks };
}

test("模型載入成功：貼上底座、隱藏探險員並把徽章移到模型頭頂", async () => {
  const fixture = makeFixture();
  const result = await loadCharacterInto(
    fixture.hooks, CHARACTER, URL, fixture.explorer, fixture.group, fixture.badge
  );
  assert.equal(result, "loaded");
  assert.equal(fixture.explorer.visible, false);
  assert.equal(fixture.group.children.includes(fixture.loaded), true);
  assert.equal(fixture.loaded.position.y, 0.02);
  assert.deepEqual(fixture.calls.normalize, [CHARACTER.fit]);
  assert.equal(fixture.calls.shadows, 1);
  assert.equal(fixture.calls.tracked, 1);
  assert.equal(fixture.badge.position.y, 0.02 + CHARACTER.fit + 0.14);
  assert.equal(fixture.calls.disposed.length, 0);
});

test("模型缺檔或損毀：保留程序化探險員與原徽章高度，不加入空模型", async () => {
  const fixture = makeFixture({ reject: true });
  const result = await loadCharacterInto(
    fixture.hooks, CHARACTER, URL, fixture.explorer, fixture.group, fixture.badge
  );
  assert.equal(result, "fallback");
  assert.equal(fixture.explorer.visible, true);
  assert.equal(fixture.group.children.includes(fixture.loaded), false);
  assert.equal(fixture.badge.position.y, 0.98);
  assert.equal(fixture.calls.tracked, 0);
});

test("場景已銷毀才收到模型：立刻釋放、不掛進場景也不改徽章", async () => {
  const fixture = makeFixture({ disposed: true });
  const result = await loadCharacterInto(
    fixture.hooks, CHARACTER, URL, fixture.explorer, fixture.group, fixture.badge
  );
  assert.equal(result, "disposed");
  assert.deepEqual(fixture.calls.disposed, [fixture.loaded]);
  assert.equal(fixture.explorer.visible, true);
  assert.equal(fixture.group.children.includes(fixture.loaded), false);
  assert.equal(fixture.badge.position.y, 0.98);
  assert.equal(fixture.calls.normalize.length, 0);
});
