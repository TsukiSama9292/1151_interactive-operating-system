// Vitest：骰子與走路動畫（工單 06）— 確定性、可跳過、可測試。
import { test } from "vitest";
import assert from "node:assert/strict";
import * as THREE from "three";
import { diceFaceEuler, diceFaceNormal, walkPlan } from "../lib/board-animation";

test("骰面朝向由點數唯一決定，1–6 互異且落在合理角度範圍", () => {
  const seen = new Set<string>();
  for (let value = 1; value <= 6; value++) {
    const euler = diceFaceEuler(value);
    assert.equal(euler.length, 3);
    for (const angle of euler) {
      assert.ok(Number.isFinite(angle));
      assert.ok(Math.abs(angle) <= Math.PI + 1e-9);
    }
    const key = euler.map((n) => n.toFixed(6)).join(",");
    assert.equal(seen.has(key), false, `點數 ${value} 的朝向不得與其他點數重複`);
    seen.add(key);
    assert.deepEqual(diceFaceEuler(value), euler, "同一點數重播結果相同");
  }
  assert.deepEqual(diceFaceEuler(0), [0, 0, 0], "非法點數回到安全朝向");
});

test("朝上面顯示擲出的點數：1–6 套用 Euler 後該面法線都指向 +y（玩家從上方讀點）", () => {
  for (let value = 1; value <= 6; value++) {
    const [x, y, z] = diceFaceEuler(value);
    const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
    const normal = new THREE.Vector3(...diceFaceNormal(value)).applyQuaternion(quat);
    assert.ok(
      Math.abs(normal.x) < 1e-9 && Math.abs(normal.y - 1) < 1e-9 && Math.abs(normal.z) < 1e-9,
      `點數 ${value} 應朝上，實際法線 (${normal.x.toFixed(2)},${normal.y.toFixed(2)},${normal.z.toFixed(2)})`
    );
    // 對面（7-value）同時朝下，符合骰子對面點數和為 7。
    const opposite = new THREE.Vector3(...diceFaceNormal(7 - value)).applyQuaternion(quat);
    assert.ok(Math.abs(opposite.y + 1) < 1e-9, `點數 ${value} 的對面應朝下`);
  }
});

test("走路計畫：步數等於點數、含落點不含起點、可繞過 GO", () => {
  const plan = walkPlan(18, 4, 20, 350);
  assert.deepEqual(plan.path, [19, 0, 1, 2]);
  assert.equal(plan.stepMs, 350);
  assert.equal(plan.totalMs, 4 * 350);

  const zero = walkPlan(7, 0, 20, 350);
  assert.deepEqual(zero.path, []);
  assert.equal(zero.totalMs, 0);
});

test("走路計畫拒絕非法輸入，不產生負時間", () => {
  assert.throws(() => walkPlan(0, -1, 20, 350), /steps/);
  assert.throws(() => walkPlan(0, 2, 20, 0), /stepMs/);
});
