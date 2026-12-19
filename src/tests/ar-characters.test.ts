// Vitest：玩家 1–4 的「範例人物」對應 — GLB 隨 repo 存在但不列入 CC0 manifest。
import { test } from "vitest";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { AR_CHARACTERS, arCharacterFor, arCharacterUrl } from "../lib/ar-characters";
import { ASSETS } from "../lib/assets";

const EXPECTED = [
  [0, "黃仁勳", "/assets/models/ar-characters/jensen_huang.glb"],
  [1, "Elon Musk", "/assets/models/ar-characters/elon_musk.glb"],
  [2, "Sam Altman", "/assets/models/ar-characters/sam_altman.glb"],
  [3, "Dario Amodei", "/assets/models/ar-characters/dario_amodei.glb"],
] as const;

test("四位玩家各配一位範例人物，索引 0..3 對應玩家 1..4", () => {
  assert.equal(AR_CHARACTERS.length, EXPECTED.length);
  AR_CHARACTERS.forEach((character, index) => {
    const [playerIndex, name, url] = EXPECTED[index];
    assert.equal(character.playerIndex, playerIndex);
    assert.equal(character.name, name);
    assert.equal(arCharacterUrl(character), url);
    assert.ok(character.fit > 0.3 && character.fit < 0.8, "範例人物高度需高於底座比例又不喧賓奪主");
  });
  assert.equal(new Set(AR_CHARACTERS.map((character) => character.path)).size, 4);
});

test("arCharacterFor 依玩家索引查詢，超出範圍回 undefined", () => {
  assert.equal(arCharacterFor(0)?.name, "黃仁勳");
  assert.equal(arCharacterFor(3)?.name, "Dario Amodei");
  assert.equal(arCharacterFor(4), undefined);
  assert.equal(arCharacterFor(-1), undefined);
});

test("範例人物 GLB 隨 repo 存在、不再被 .gitignore 排除，且不列入 CC0 assets manifest", () => {
  const manifestPaths = new Set(ASSETS.map((entry) => entry.path));
  const gitignore = readFileSync(".gitignore", "utf-8");
  for (const character of AR_CHARACTERS) {
    assert.match(character.path, /^public\/assets\/models\/ar-characters\/[a-z_]+\.glb$/);
    assert.equal(manifestPaths.has(character.path), false, `${character.path} 不可列入 assets.json`);
    assert.ok(existsSync(join(process.cwd(), character.path)), `${character.path} 應隨 repo 存在`);
  }
  assert.equal(
    gitignore.includes("public/assets/models/ar-characters/"),
    false,
    "範例人物目錄不應再被 .gitignore 排除",
  );
  // 已被版控追蹤（CI 檢出即含檔案；本機未 git add 時此斷言會提醒先納入版控）。
  const tracked = execFileSync("git", ["ls-files", "--", "public/assets/models/ar-characters"], {
    encoding: "utf8",
  });
  for (const character of AR_CHARACTERS) {
    assert.ok(tracked.includes(character.path), `${character.path} 應被版控追蹤`);
  }
});
