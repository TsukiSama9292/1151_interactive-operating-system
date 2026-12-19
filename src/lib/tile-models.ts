// 格磚主題規格 — 純資料與映射，不碰 WebGL／DOM（工單 09）。
// 20 格依型別／名稱／等級映射到 13 款主題模型；3D 場景、2D 小地圖與列印稿共用同一份規格。
import type { TileSpace } from "./board-space";

export interface TileModelTheme {
  themeId: string;
  label: string;
  /** 與名牌共用的圖示字元（不靠顏色單獨辨識）。 */
  icon: string;
  /** 模型高出格面的高度（世界單位），介於 0.35–0.55，低於中央地標。 */
  height: number;
}

export const TILE_MODEL_THEMES: readonly TileModelTheme[] = Object.freeze([
  { themeId: "go-arch", label: "GO 拱門", icon: "▶", height: 0.5 },
  { themeId: "quiz-1", label: "題目・基礎", icon: "?", height: 0.35 },
  { themeId: "quiz-2", label: "題目・進階", icon: "?", height: 0.45 },
  { themeId: "quiz-3", label: "題目・挑戰", icon: "?", height: 0.55 },
  { themeId: "chance-device", label: "機會", icon: "✦", height: 0.42 },
  { themeId: "fate-crystal", label: "命運", icon: "☁", height: 0.52 },
  { themeId: "jail-bars", label: "監獄", icon: "⛓", height: 0.48 },
  { themeId: "event-energy-tower", label: "算力補給", icon: "⚡", height: 0.5 },
  { themeId: "event-gate", label: "停機維護", icon: "⚡", height: 0.38 },
  { themeId: "event-turbine", label: "綠能機房", icon: "⚡", height: 0.53 },
  { themeId: "event-lock", label: "資料外洩", icon: "⚡", height: 0.4 },
  { themeId: "event-gavel", label: "違規訓練", icon: "⚡", height: 0.44 },
  { themeId: "event-rocket", label: "模型上線", icon: "⚡", height: 0.55 },
]);

const BY_ID = new Map(TILE_MODEL_THEMES.map((t) => [t.themeId, t]));

const EVENT_THEME_BY_NAME: Readonly<Record<string, string>> = Object.freeze({
  算力補給: "event-energy-tower",
  停機維護: "event-gate",
  綠能機房: "event-turbine",
  資料外洩: "event-lock",
  違規訓練: "event-gavel",
  模型上線: "event-rocket",
});

/** 未知事件格的通用模型（不在正式 13 款清單內，僅作降級）。 */
export const GENERIC_EVENT_THEME: TileModelTheme = Object.freeze({
  themeId: "event-generic", label: "事件", icon: "⚡", height: 0.4,
});

export interface TileThemeInput {
  type: string;
  name?: string;
  level?: number;
}

/** 格位 → 主題模型規格；未知型別退回通用事件模型，不拋例外。 */
export function themeForTile(tile: TileThemeInput): TileModelTheme {
  switch (tile.type) {
    case "start":
      return BY_ID.get("go-arch")!;
    case "chance":
      return BY_ID.get("chance-device")!;
    case "fate":
      return BY_ID.get("fate-crystal")!;
    case "jail":
      return BY_ID.get("jail-bars")!;
    case "quiz": {
      const level = tile.level === 3 ? 3 : tile.level === 2 ? 2 : 1;
      return BY_ID.get(`quiz-${level}`)!;
    }
    case "event": {
      const id = EVENT_THEME_BY_NAME[tile.name ?? ""];
      return (id && BY_ID.get(id)) || GENERIC_EVENT_THEME;
    }
    default:
      return GENERIC_EVENT_THEME;
  }
}

/**
 * 模型錨點：格中心沿 outward 外移（落在磚面外側約六成處），
 * 內側留給名牌與代表物站位。
 */
export function modelAnchorFor(tile: TileSpace): [number, number, number] {
  // 外移 0.34＋基座半深 ≤0.13，內緣 ≥0.21，剛好讓開代表物站位（0.42 立方體半邊 0.21）。
  const offset = Math.min(tile.size[0], tile.size[1]) * 0.34;
  return [
    tile.position[0] + tile.outward[0] * offset,
    tile.position[1],
    tile.position[2] + tile.outward[1] * offset,
  ];
}
