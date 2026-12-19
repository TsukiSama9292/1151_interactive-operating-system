// 環境動態與動作姿勢 — 純計算、確定性時間軸，不碰 React／DOM／Three.js。
// 所有姿勢只由時間與參數決定：同一輸入永遠得到同一姿勢，跳過動畫就是把時間直接推到終點。

export const FLOATING_PERIOD_MS = 7000;
export const FLOATING_BOB_AMPLITUDE = 0.05;

/** 落地擠壓的回復時間（毫秒）。 */
export const LAND_SQUASH_MS = 160;

function positiveModulo(value: number, period: number): number {
  return ((value % period) + period) % period;
}

// 浮島上下浮動：正弦 ±振幅，不同相位錯開。
export function floatingBob(tMs: number, phase: number): number {
  return FLOATING_BOB_AMPLITUDE * Math.sin((2 * Math.PI * tMs) / FLOATING_PERIOD_MS + phase);
}

// 植被擺動：雙頻正弦低幅度疊加，尖端比根部擺更多由呼叫端的樞軸決定。
export function vegetationSway(tMs: number, phase: number): number {
  return 0.035 * Math.sin(tMs * 0.0011 + phase) + 0.015 * Math.sin(tMs * 0.0023 + phase * 1.7);
}

export interface WaterScroll {
  layerA: [number, number];
  layerB: [number, number];
}

// 水面雙層法線捲動：兩層以不同速度與方向移動，週期回到原點（無縫平鋪前提）。
export function waterScroll(tMs: number): WaterScroll {
  const cycleA = positiveModulo(tMs, 12000) / 12000;
  const cycleB = positiveModulo(tMs, 20000) / 20000;
  return {
    layerA: [cycleA, (cycleA * 2) % 1],
    layerB: [(1 - cycleB) % 1, (cycleB * 3) % 1],
  };
}

// 整數雜湊把 seed 映到 [0,1)，供粒子／鳥群取確定性頻率與相位，不依賴亂數狀態。
export function hash01(seed: number, salt: number): number {
  let h = (seed * 2654435761 + salt * 40503) >>> 0;
  h = (h ^ (h >>> 13)) >>> 0;
  h = Math.imul(h, 0x5bd1e995) >>> 0;
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

// 粒子漂移：三軸雙頻正弦，位移有界；塵埃與螢火共用同一函式、只差相位與振幅縮放。
export function particleDrift(seed: number, tMs: number): [number, number, number] {
  const axis = (salt: number, amp: number, baseFreq: number) => {
    const f1 = 0.7 + hash01(seed, salt) * 0.8;
    const f2 = 0.7 + hash01(seed, salt + 11) * 0.8;
    const p1 = hash01(seed, salt + 23) * Math.PI * 2;
    const p2 = hash01(seed, salt + 37) * Math.PI * 2;
    return amp * (0.65 * Math.sin(tMs * 0.00021 * f1 * baseFreq + p1) + 0.35 * Math.sin(tMs * 0.00053 * f2 * baseFreq + p2));
  };
  return [axis(1, 0.4, 1), axis(2, 0.3, 0.8), axis(3, 0.4, 1.15)];
}

export interface BirdPose {
  position: [number, number, number];
  /** 飛行方向的 yaw（弧度），模型以 +z 為前方時直接作 rotation.y。 */
  heading: number;
}

const FLOCK_RADII = [9, 11.5, 14] as const;
const FLOCK_PERIODS_MS = [46000, 58000, 70000] as const;

// 遠景鳥群繞島飛行：依群別給半徑、週期與方向，群內鳥只差角度與高度微差。
export function birdOrbit(tMs: number, flock: number, bird: number): BirdPose {
  const lane = ((flock % 3) + 3) % 3;
  const direction = lane % 2 === 0 ? 1 : -1;
  const radius = FLOCK_RADII[lane] + bird * 1.2;
  const angle = direction * ((2 * Math.PI * tMs) / FLOCK_PERIODS_MS[lane]) + lane * 2.1 + bird * 0.35;
  const position: [number, number, number] = [
    radius * Math.sin(angle),
    2.2 + lane * 0.4 + 0.35 * Math.sin(tMs * 0.0007 + bird),
    radius * Math.cos(angle),
  ];
  const vx = radius * Math.cos(angle) * direction;
  const vz = -radius * Math.sin(angle) * direction;
  return { position, heading: Math.atan2(vx, vz) };
}

// 落地擠壓：落地瞬間壓縮、帶阻尼振盪回復；未落地回傳 1。
export function landSquash(elapsedSinceLandMs: number): number {
  if (elapsedSinceLandMs < 0) return 1;
  const q = elapsedSinceLandMs / LAND_SQUASH_MS;
  if (q >= 1) return 1;
  return 1 - 0.28 * Math.exp(-5 * q) * Math.cos(q * 7);
}

export interface DicePose {
  /** 相對靜止高度的額外高度（世界單位）。 */
  height: number;
  rotation: [number, number, number];
  scaleY: number;
  scaleXZ: number;
}

const DICE_SPIN: readonly [number, number, number] = [Math.PI * 4, Math.PI * 6, Math.PI * 2];

// 骰子拋物線：高度 sin 曲線，翻滾以 ease-out 衰減到最終面（起始姿勢與最終面只差整圈，不跳面），
// 落地後接 landSquash；總時長由呼叫端決定（durationMs），姿勢完全由經過時間決定、可重播。
export function diceThrowPose(elapsedMs: number, durationMs: number, finalEuler: readonly [number, number, number]): DicePose {
  const duration = Math.max(1, durationMs);
  const t = Math.max(0, elapsedMs);
  if (t >= duration) {
    const squashY = landSquash(t - duration);
    return {
      height: 0,
      rotation: [finalEuler[0], finalEuler[1], finalEuler[2]],
      scaleY: squashY,
      scaleXZ: 1 + (1 - squashY) * 0.55,
    };
  }
  const p = t / duration;
  const easeOut = 1 - (1 - p) ** 3;
  const remain = 1 - easeOut;
  const stretch = Math.sin(Math.PI * p);
  return {
    height: Math.sin(Math.PI * p) * 0.9,
    rotation: [
      finalEuler[0] + remain * DICE_SPIN[0],
      finalEuler[1] + remain * DICE_SPIN[1],
      finalEuler[2] + remain * DICE_SPIN[2],
    ],
    scaleY: 1 + 0.06 * stretch,
    scaleXZ: 1 - 0.03 * stretch,
  };
}

/** 單步相鄰（含棋盤繞圈接縫）才走跳躍動畫；同格或多格直接瞬移。 */
export function isStepHop(fromTile: number, toTile: number, boardSize: number): boolean {
  if (boardSize <= 1 || fromTile === toTile) return false;
  const diff = positiveModulo(toTile - fromTile, boardSize);
  return diff === 1 || diff === boardSize - 1;
}

export interface HopPose {
  height: number;
  scaleY: number;
  scaleXZ: number;
}

// 代表物單步跳躍：空中拉伸、落地壓縮回復。
export function hopPose(elapsedMs: number, durationMs: number): HopPose {
  const duration = Math.max(1, durationMs);
  if (elapsedMs < 0) return { height: 0, scaleY: 1, scaleXZ: 1 };
  if (elapsedMs >= duration) {
    const squashY = landSquash(elapsedMs - duration);
    return { height: 0, scaleY: squashY, scaleXZ: 1 + (1 - squashY) * 0.55 };
  }
  const p = elapsedMs / duration;
  const arc = Math.sin(Math.PI * p);
  return { height: arc * 0.3, scaleY: 1 + 0.13 * arc, scaleXZ: 1 - 0.06 * arc };
}

// 經過格位光暈脈動：依亮起順序錯相位，落點由呼叫端固定不脈動。
export function glowPulseOpacity(tMs: number, order: number): number {
  return 0.62 + 0.28 * Math.sin(tMs * 0.004 - order * 0.9);
}

export interface BirdWingPose {
  /** 翅膀繞飛行方向軸的角度（弧度）：正值上揚、負值下壓。 */
  wingAngle: number;
  gliding: boolean;
}

const WING_CYCLE_MS = 6000;

/**
 * 海鳥拍翅／滑翔交替（工單 11）：每 6 秒循環，前 40% 為滑翔（翅膀固定微上揚），
 * 其餘拍翅（正弦擺動）；每隻鳥相位由索引雜湊錯開，姿勢完全由時間決定。
 */
export function birdWingPose(tMs: number, bird: number): BirdWingPose {
  const phase = hash01(bird, 91) * WING_CYCLE_MS;
  const local = positiveModulo(tMs + phase, WING_CYCLE_MS);
  const p = local / WING_CYCLE_MS;
  if (p < 0.4) return { wingAngle: 0.22, gliding: true };
  const flapT = (local - WING_CYCLE_MS * 0.4) / (WING_CYCLE_MS * 0.6);
  // 基準 0.22 與滑翔角相同、整圈相位使起訖 sin 皆為 0：段界不跳變。
  return { wingAngle: Math.sin(flapT * Math.PI * 2 * 3) * 0.68 + 0.22, gliding: false };
}

export interface SteamPuffPose {
  /** 自排氣口上升的高度（世界單位，0–1.4）。 */
  rise: number;
  /** 蒸氣球縮放（隨上升膨脹）。 */
  scale: number;
}

const STEAM_CYCLE_MS = 6000;

/** 資料中心蒸氣循環（工單 11）：6 秒上升一輪，各 seed 相位錯開；回到起點與 t=0 一致；尾段縮小避免重置跳變。 */
export function steamPuffPose(tMs: number, seed: number): SteamPuffPose {
  const phase = hash01(seed, 77);
  const p = positiveModulo(tMs / STEAM_CYCLE_MS + phase, 1);
  const tailShrink = p > 0.9 ? 1 - (p - 0.9) * 5 : 1;
  return { rise: p * 1.4, scale: (0.5 + p * 1.3) * tailShrink };
}
