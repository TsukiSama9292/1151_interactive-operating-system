// 撤回快照：純資料堆疊，核心不保存歷史；由 UI/storage 在每次狀態轉移後存入。
// 快照只保留可序列化狀態（去掉顯示層 _board 與 savedAt），可安全進 localStorage。
import type { GameState } from "./types";

export interface UndoAvailability {
  canUndo: boolean;
  reason: string;
}

// 完整複製一份狀態；_board 是顯示層資料，savedAt 是存檔時間，都不進快照。
export function snapshotOf(state: GameState): GameState {
  const rest = structuredClone(state) as GameState & { savedAt?: number };
  delete (rest as { _board?: unknown })._board;
  delete rest.savedAt;
  return rest;
}

// 推入快照：最多保留 limit 筆（最近 N 步）；與上一筆完全相同時不重複計步。
export function pushSnapshot(stack: GameState[], state: GameState, limit: number): GameState[] {
  const snapshot = snapshotOf(state);
  const last = stack[stack.length - 1];
  if (last && JSON.stringify(last) === JSON.stringify(snapshot)) return stack;
  const next = [...stack, snapshot];
  return next.length > limit ? next.slice(next.length - limit) : next;
}

// 換手封印：下一位玩家擲骰時，只留下本回合（turnSeq）的快照。
// 不能用 turnIndex：跳過回合後同一位玩家的 turnIndex 會重複，舊回合快照會被誤留。
export function sealSnapshots(stack: GameState[], turnSeq: number): GameState[] {
  return stack.filter((snapshot) => snapshot.turnSeq === turnSeq);
}

export function popSnapshot(stack: GameState[]): { state: GameState; rest: GameState[] } {
  if (stack.length === 0) throw new Error("no snapshot to undo");
  return {
    state: structuredClone(stack[stack.length - 1]),
    rest: stack.slice(0, -1),
  };
}

// 撤回可用範圍：特效播放中不可撤回；沒有快照或快照已不屬於目前回合時顯示原因。
// 允許的回合身分：目前回合（同 turnSeq），或剛結算完的上一個回合（turnSeq - 1），
// 後者支撐「結算後、下一位擲骰前仍可撤回」；更舊的快照視為失效，避免跳回上一輪。
export function undoStatus(stack: GameState[], state: GameState | null, animating: boolean): UndoAvailability {
  if (animating) return { canUndo: false, reason: "動畫或特效播放中，請先跳過再撤回" };
  const top = stack[stack.length - 1];
  if (!top) return { canUndo: false, reason: "本回合沒有可撤回的步驟（換手後上一回合即封存）" };
  if (!state || (top.turnSeq !== state.turnSeq && top.turnSeq !== state.turnSeq - 1)) {
    return { canUndo: false, reason: "撤回記錄已不屬於目前回合，已失效" };
  }
  return { canUndo: true, reason: "" };
}
