// Vitest：玩家 1–4 的 Demo 名人公仔對應 — 模型檔不進版控，只驗規格資料與授權邊界。
import { test } from "vitest";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AR_CHARACTERS, arCharacterFor, arCharacterUrl } from "../lib/ar-characters";
import { ASSETS } from "../lib/assets";

const EXPECTED = [
  [0, "黃仁勳", "/assets/models/ar-characters/jensen_huang.glb"],
  [1, "Elon Musk", "/assets/models/ar-characters/elon_musk.glb"],
  [2, "Sam Altman", "/assets/models/ar-characters/sam_altman.glb"],
  [3, "Dario Amodei", "/assets/models/ar-characters/dario_amodei.glb"],
] as const;

test("四位玩家各配一位名人公仔，索引 0..3 對應玩家 1..4", () => {
  assert.equal(AR_CHARACTERS.length, EXPECTED.length);
  AR_CHARACTERS.forEach((character, index) => {
    const [playerIndex, name, url] = EXPECTED[index];
    assert.equal(character.playerIndex, playerIndex);
    assert.equal(character.name, name);
    assert.equal(arCharacterUrl(character), url);
    assert.ok(character.fit > 0.3 && character.fit < 0.8, "公仔高度需高於底座比例又不喧賓奪主");
  });
  assert.equal(new Set(AR_CHARACTERS.map((character) => character.path)).size, 4);
});

test("arCharacterFor 依玩家索引查詢，超出範圍回 undefined", () => {
  assert.equal(arCharacterFor(0)?.name, "黃仁勳");
  assert.equal(arCharacterFor(3)?.name, "Dario Amodei");
  assert.equal(arCharacterFor(4), undefined);
  assert.equal(arCharacterFor(-1), undefined);
});

test("Demo 模型路徑不在 assets manifest，且該目錄列 .gitignore 不進版控", () => {
  const manifestPaths = new Set(ASSETS.map((entry) => entry.path));
  const gitignore = readFileSync(".gitignore", "utf-8");
  for (const character of AR_CHARACTERS) {
    assert.match(character.path, /^public\/assets\/models\/ar-characters\/[a-z_]+\.glb$/);
    assert.equal(manifestPaths.has(character.path), false, `${character.path} 不可列入 assets.json`);
  }
  assert.ok(gitignore.includes("public/assets/models/ar-characters/"), "Demo 公仔目錄必須列 .gitignore");
});
