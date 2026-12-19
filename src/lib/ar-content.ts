// AR 內容規格 — 純計算，不碰 WebGL／DOM／遊戲狀態。
// 由 board.json 與玩家狀態產生簡化疊合資料（工單 05）：
// 只做當前格光環、GPU 數值牌、當前玩家提示三種，不做整張 3D 棋盤或 20 格 3D 模型。

import { tileScreenCenter, mapImageToDisplay } from "./ar-render";
import { ringCell } from "./ui";

const ICONS = { start: "▶", quiz: "?", event: "⚡", chance: "✦", fate: "☁", jail: "⛓" };
const LABELS: Record<string, string> = {
  start: "GO",
  quiz: "題目",
  event: "事件",
  chance: "機會",
  fate: "命運",
  jail: "監獄",
};
const EFFECTS = {
  quizCorrect: { icon: "✓", label: "答對", duration: 700 },
  quizWrong: { icon: "!", label: "答錯", duration: 500 },
  card: { icon: "★", label: "抽卡", duration: 600 },
};

function positionOf(tile: any, project: any, refs: any, viewport: any) {
  return mapImageToDisplay(tileScreenCenter(tile, project, refs), viewport);
}

// 格位型別指示：每格一個圖示＋文字標籤，不依賴顏色單獨傳達資訊。
export function tileIndicatorSpecs(board: any, project: any, refs: any, viewport = null) {
  if (!project) return [];
  return board.tiles.map((t: any) => ({
    tile: t.index,
    kind: t.type,
    icon: (ICONS as any)[t.type] ?? "·",
    label: t.name ?? (LABELS as any)[t.type] ?? t.type,
    position: positionOf(t.index, project, refs, viewport),
  }));
}

/**
 * 透視格框（工單 13）：每格四角在棋盤座標 → 投影 → contain 顯示盒映射。
 * 角點順序固定為左上、右上、右下、左下（棋盤座標系）；投影失敗的角點為 null，渲染層跳過整格。
 */
export function tileFrameSpecs(board: any, project: any, refs: any, viewport: any = null) {
  if (!project || !Array.isArray(board?.tiles)) return [];
  const size: number = refs?.size ?? 6;
  const origin: number[] = refs?.boardOrigin ?? [0, 0];
  const cell: number = refs?.cell ?? 130;
  return board.tiles.map((t: any) => {
    const { row, col } = ringCell(t.index, size);
    const corners = [
      [origin[0] + col * cell, origin[1] + row * cell],
      [origin[0] + (col + 1) * cell, origin[1] + row * cell],
      [origin[0] + (col + 1) * cell, origin[1] + (row + 1) * cell],
      [origin[0] + col * cell, origin[1] + (row + 1) * cell],
    ].map((point) => {
      const projected = project(point[0], point[1]);
      return projected ? mapImageToDisplay(projected, viewport) : null;
    });
    return { tile: t.index, kind: t.type, corners };
  });
}

/**
 * 當前格全息規格（工單 14）：只有當前玩家所在格一筆，錨定格中央；
 * 無投影／狀態不完整時回 null，渲染層只剩既有光環（投影缺失時無從定位任何疊層），不拋例外。
 */
export function hologramSpec(state: any, board: any, project: any, refs: any, viewport: any = null, { reducedMotion = false }: { reducedMotion?: boolean } = {}) {
  if (!project || !state || !Array.isArray(state.players) || state.players.length === 0) return null;
  const current = state.players[state.turnIndex];
  if (!current || typeof current.position !== "number" || !Array.isArray(board?.tiles)) return null;
  const tile = board.tiles.find((t: any) => t.index === current.position);
  if (!tile) return null;
  const position = positionOf(current.position, project, refs, viewport);
  if (!position) return null;
  const scale = viewport?.srcWidth ? Math.min(viewport.width / (viewport.srcWidth || 1280), viewport.height / (viewport.srcHeight || 1040)) : 1;
  return {
    tile: current.position,
    kind: tile.type,
    icon: (ICONS as any)[tile.type] ?? "·",
    label: tile.name ?? (LABELS as any)[tile.type] ?? tile.type,
    position,
    size: (refs?.cell ?? 130) * 0.34 * scale,
    animated: !reducedMotion,
  };
}

// 簡化疊合規格：當前格光環 + GPU 數值牌 + 當前玩家提示（皆為資料，不含模型載入）。
// 狀態不完整（玩家缺失／turnIndex 越界／格位缺值）時回空規格降級，絕不拋例外中斷遊戲。
export function simplifiedOverlaySpecs(state: any, board: any, project: any, refs: any, viewport = null) {
  const empty = { halo: null, gpuCards: [], turnHint: null } as const;
  if (!project || !state || !Array.isArray(state.players) || state.players.length === 0) return { ...empty };
  const current = state.players[state.turnIndex];
  if (!current || typeof current.position !== "number" || !Array.isArray(board?.tiles)) return { ...empty };
  const haloTile = current.position;
  const halo = {
    tile: haloTile,
    kind: board.tiles.find((t: any) => t.index === haloTile)?.type ?? "?",
    position: positionOf(haloTile, project, refs, viewport),
  };
  const gpuCards = state.players
    .filter((p: any) => typeof p?.position === "number")
    .map((p: any) => ({
      playerId: p.id,
      name: typeof p.name === "string" ? p.name : String(p.id ?? "?"),
      gpu: typeof p.gpu === "number" ? p.gpu : 0,
      label: `${typeof p.name === "string" ? p.name : String(p.id ?? "?")} ${typeof p.gpu === "number" ? p.gpu : 0} GPU`,
      position: positionOf(p.position, project, refs, viewport),
    }));
  const turnHint = {
    playerId: current.id,
    label: `${typeof current.name === "string" ? current.name : String(current.id ?? "?")} 的回合`,
    position: halo.position,
  };
  return { halo, gpuCards, turnHint };
}

// 答題／抽卡特效：有圖示與文字；reducedMotion 時只切換狀態不做位移縮放。
export function effectSpec(kind: any, { reducedMotion = false }: any = {}) {
  const base = (EFFECTS as any)[kind] ?? { icon: "·", label: "事件", duration: 400 };
  return { kind, ...base, animated: !reducedMotion };
}
