// AR 內容規格 — 純計算，不碰 WebGL／DOM／遊戲狀態。
// 由 board.json 與玩家狀態產生 3D 模型／指示／特效的資料，渲染層只照規格畫。

import { tileScreenCenter, mapImageToDisplay } from "./ar-render.js";

const ICONS = { start: "▶", quiz: "?", station: "▣", chance: "✦", fate: "☁", charging: "⚡" };
const LABELS = { start: "起點", quiz: "填空", station: "算力站", chance: "機會", fate: "命運", charging: "充電" };
const EFFECTS = {
  quizCorrect: { icon: "✓", label: "答對", duration: 700 },
  quizWrong: { icon: "!", label: "答錯", duration: 500 },
  card: { icon: "★", label: "抽卡", duration: 600 },
};

function positionOf(tile: any, project: any, refs: any, viewport: any) {
  return mapImageToDisplay(tileScreenCenter(tile, project, refs), viewport);
}

// 算力站 3D 模型：依 board 的 station 格產生，owner 為玩家索引或 null。
export function stationSpecs(board: any, players: any, project: any, refs: any, viewport = null) {
  if (!project) return [];
  return board.tiles
    .filter((t: any) => t.type === "station")
    .map((t: any) => {
      const owner = players.findIndex((p: any) => (p.stations ?? []).includes(t.index));
      return {
        tile: t.index,
        position: positionOf(t.index, project, refs, viewport),
        owner: owner < 0 ? null : owner,
        owned: owner >= 0,
        price: t.price,
        toll: t.toll,
      };
    });
}

// 格位型別指示：每格一個圖示＋文字標籤，不依賴顏色單獨傳達資訊。
export function tileIndicatorSpecs(board: any, project: any, refs: any, viewport = null) {
  if (!project) return [];
  return board.tiles.map((t: any) => ({
    tile: t.index,
    kind: t.type,
    icon: (ICONS as any)[t.type] ?? "·",
    label: (LABELS as any)[t.type] ?? t.name,
    position: positionOf(t.index, project, refs, viewport),
  }));
}

// 答題／抽卡特效：有圖示與文字；reducedMotion 時只切換狀態不做位移縮放。
export function effectSpec(kind: any, { reducedMotion = false }: any = {}) {
  const base = (EFFECTS as any)[kind] ?? { icon: "·", label: "事件", duration: 400 };
  return { kind, ...base, animated: !reducedMotion };
}
