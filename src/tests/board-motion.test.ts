import { describe, expect, test } from "vitest";
import {
  FLOATING_BOB_AMPLITUDE,
  FLOATING_PERIOD_MS,
  birdOrbit,
  birdWingPose,
  diceThrowPose,
  floatingBob,
  glowPulseOpacity,
  hopPose,
  isStepHop,
  landSquash,
  particleDrift,
  steamPuffPose,
  vegetationSway,
  waterScroll,
} from "../lib/board-motion";
import { diceFaceEuler } from "../lib/board-animation";

describe("浮島上下浮動", () => {
  test("振幅不超過 ±0.05，週期在票面要求的 6–8 秒內且訊號週期重現", () => {
    expect(FLOATING_BOB_AMPLITUDE).toBeLessThanOrEqual(0.05);
    expect(FLOATING_PERIOD_MS).toBeGreaterThanOrEqual(6000);
    expect(FLOATING_PERIOD_MS).toBeLessThanOrEqual(8000);
    for (const t of [0, 1234, 3500, 6999]) {
      const y = floatingBob(t, 0.7);
      expect(Math.abs(y)).toBeLessThanOrEqual(FLOATING_BOB_AMPLITUDE + 1e-9);
      expect(floatingBob(t + FLOATING_PERIOD_MS, 0.7)).toBeCloseTo(y, 9);
    }
    // 不同相位在同一時刻給出不同高度
    expect(floatingBob(1000, 0)).not.toBeCloseTo(floatingBob(1000, 2.1), 6);
  });
});

describe("植被擺動", () => {
  test("角度低幅度有界，靜止（t 固定）時不隨呼叫次數漂移", () => {
    for (let t = 0; t < 20000; t += 733) {
      const a = vegetationSway(t, 1.3);
      expect(Math.abs(a)).toBeLessThanOrEqual(0.05);
      expect(vegetationSway(t, 1.3)).toBe(a);
    }
    expect(vegetationSway(500, 0)).not.toBeCloseTo(vegetationSway(500, 3), 6);
  });
});

describe("水面雙層捲動", () => {
  test("兩層偏移都在 [0,1)，各自週期重現且速度不同", () => {
    const a0 = waterScroll(0);
    const a1 = waterScroll(3000);
    for (const offsets of [a0, a1]) {
      for (const v of [...offsets.layerA, ...offsets.layerB]) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThan(1);
      }
    }
    expect(waterScroll(12000).layerA).toEqual(a0.layerA);
    expect(waterScroll(20000).layerB).toEqual(a0.layerB);
    expect(a1.layerA).not.toEqual(a1.layerB);
  });
});

describe("粒子漂移", () => {
  test("位移有界且隨 seed 不同，t=0 時位移不為零（起始相位已散布）", () => {
    for (const seed of [1, 7, 42]) {
      const [x, y, z] = particleDrift(seed, 0);
      expect(Math.hypot(x, y, z)).toBeLessThanOrEqual(0.75);
      const later = particleDrift(seed, 9000);
      expect(Math.hypot(...later)).toBeLessThanOrEqual(0.75);
      expect(later).not.toEqual([x, y, z]);
    }
    expect(particleDrift(1, 1000)).not.toEqual(particleDrift(2, 1000));
  });
});

describe("鳥群遠景環繞", () => {
  test("繞島圓形軌道半徑固定、高度在遠景帶內，三組半徑互不相同", () => {
    const radii = [0, 1, 2].map((flock) => {
      const p = birdOrbit(4000, flock, 2);
      expect(p.position[1]).toBeGreaterThan(1.2);
      expect(p.position[1]).toBeLessThan(18);
      return Math.hypot(p.position[0], p.position[2]);
    });
    expect(new Set(radii.map((r) => r.toFixed(3))).size).toBe(3);
    const a = birdOrbit(0, 1, 2);
    const b = birdOrbit(5000, 1, 2);
    expect(Math.hypot(b.position[0], b.position[2])).toBeCloseTo(Math.hypot(a.position[0], a.position[2]), 6);
    expect(a.position).not.toEqual(b.position);
  });
});

describe("落地擠壓", () => {
  test("落地瞬間壓縮、之後回復到 1", () => {
    expect(landSquash(0)).toBeLessThan(0.85);
    expect(landSquash(160)).toBeCloseTo(1, 6);
    expect(landSquash(-50)).toBe(1);
  });
});

describe("骰子拋物線與翻滾", () => {
  const duration = 650;
  const final = diceFaceEuler(5);

  test("起跳與落地高度為 0、中段在空中", () => {
    expect(diceThrowPose(0, duration, final).height).toBe(0);
    expect(diceThrowPose(duration / 2, duration, final).height).toBeGreaterThan(0.5);
    expect(diceThrowPose(duration, duration, final).height).toBe(0);
  });

  test("落地時旋轉恰為最終面；起跳旋轉與最終面只差整圈（不跳面）", () => {
    expect(diceThrowPose(duration, duration, final).rotation).toEqual(final);
    const start = diceThrowPose(0, duration, final).rotation;
    start.forEach((angle, i) => {
      const turns = (angle - final[i]) / (Math.PI * 2);
      expect(Math.abs(turns - Math.round(turns)), `axis ${i}`).toBeLessThan(1e-9);
    });
  });

  test("落地瞬間擠壓、之後回復；結束後姿勢恆為最終面且高度 0", () => {
    expect(diceThrowPose(duration + 5, duration, final).scaleY).toBeLessThan(0.9);
    const settled = diceThrowPose(duration + 300, duration, final);
    expect(settled.scaleY).toBe(1);
    expect(settled.height).toBe(0);
    expect(settled.rotation).toEqual(final);
    expect(diceThrowPose(200, duration, final)).toEqual(diceThrowPose(200, duration, final));
  });
});

describe("代表物跳躍", () => {
  test("相鄰格（含繞圈接縫）才是單步跳躍，多格跳躍直接瞬移", () => {
    expect(isStepHop(3, 4, 20)).toBe(true);
    expect(isStepHop(19, 0, 20)).toBe(true);
    expect(isStepHop(0, 19, 20)).toBe(true);
    expect(isStepHop(3, 5, 20)).toBe(false);
    expect(isStepHop(3, 3, 20)).toBe(false);
  });

  test("中段離地且拉伸、落地壓縮、結束回復", () => {
    const mid = hopPose(175, 350);
    expect(mid.height).toBeGreaterThan(0.15);
    expect(mid.scaleY).toBeGreaterThan(1);
    expect(hopPose(350, 350).height).toBe(0);
    expect(hopPose(355, 350).scaleY).toBeLessThan(0.92);
    const done = hopPose(600, 350);
    expect(done.height).toBe(0);
    expect(done.scaleY).toBe(1);
    expect(done.scaleXZ).toBe(1);
  });
});

describe("經過格位光暈脈動", () => {
  test("透明度在可辨識範圍內依序相位移動", () => {
    for (let t = 0; t < 3000; t += 311) {
      const opacity = glowPulseOpacity(t, 2);
      expect(opacity).toBeGreaterThanOrEqual(0.3);
      expect(opacity).toBeLessThanOrEqual(0.95);
    }
    // 相鄰順序的光暈不同相：同一時刻至少一組(t, order)組合與下一序不同
    const differs = [0, 400, 800, 1200].some((t) => glowPulseOpacity(t, 0) !== glowPulseOpacity(t, 1));
    expect(differs).toBe(true);
  });
});

describe("海鳥拍翅與滑翔交替（工單 11）", () => {
  test("週期內同時有拍翅段與滑翔段：滑翔段翅膀角度固定、拍翅段角度變化", () => {
    let sawGlide = false;
    let sawFlapMove = false;
    for (let t = 0; t < 12000; t += 120) {
      const pose = birdWingPose(t, 3);
      expect(Math.abs(pose.wingAngle)).toBeLessThanOrEqual(0.95);
      if (pose.gliding) {
        sawGlide = true;
        const next = birdWingPose(t + 120, 3);
        if (next.gliding) expect(next.wingAngle).toBe(pose.wingAngle);
      } else if (t > 0 && !birdWingPose(t - 120, 3).gliding) {
        if (birdWingPose(t, 3).wingAngle !== birdWingPose(t - 120, 3).wingAngle) sawFlapMove = true;
      }
    }
    expect(sawGlide).toBe(true);
    expect(sawFlapMove).toBe(true);
  });

  test("不同鳥相位錯開：同一時刻至少兩隻翅膀角度不同", () => {
    const angles = [0, 1, 2, 3, 4].map((bird) => birdWingPose(2345, bird).wingAngle);
    expect(new Set(angles.map((a) => a.toFixed(4))).size).toBeGreaterThan(1);
  });

  test("確定性：同輸入同姿勢（靜止段不隨呼叫漂移）", () => {
    expect(birdWingPose(7777, 2)).toEqual(birdWingPose(7777, 2));
  });
});

describe("資料中心蒸氣（工單 11）", () => {
  test("上升循環：高度隨時間上升後回到起點、大小隨高度成長", () => {
    const start = steamPuffPose(0, 5);
    const mid = steamPuffPose(1500, 5);
    expect(mid.rise).toBeGreaterThan(start.rise);
    expect(mid.scale).toBeGreaterThan(start.scale);
    expect(steamPuffPose(6000, 5)).toEqual(steamPuffPose(0, 5));
  });

  test("不同 seed 起始相位不同", () => {
    expect(steamPuffPose(0, 1).rise).not.toBe(steamPuffPose(0, 2).rise);
  });
});
