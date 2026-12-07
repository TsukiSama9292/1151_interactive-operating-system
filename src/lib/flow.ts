// CV 事件 → 遊戲狀態的整合層（純函式，可測試）。
// 只負責把「棋子到了哪一格」翻譯成核心狀態機的合法轉移；
// 真正的 phase 改變仍由 core.js 的 movePlayer／triggerTile 決定。

import { PHASE, movePlayer, triggerTile } from "./core.js";

// 是否為「目前玩家」的換格事件；非目前玩家或原地未動一律忽略。
export function isMoveForCurrentPlayer(state: any, arucoId: any, tile: any, refs: any) {
  if (!state) return false;
  const index = refs.playerIds.indexOf(arucoId);
  if (index < 0 || index !== state.turnIndex) return false;
  return tile !== state.players[state.turnIndex].position;
}

// 棋子是否落在骰子點數的預期落點（CV 路徑用；手動覆蓋可指定任意格）。
export function isDiceMatch(state: any, tile: any, ctx: any) {
  const player = state.players[state.turnIndex];
  const size = ctx.board.tiles.length;
  return ((tile - player.position) % size + size) % size === state.dice;
}

// 把辨識／手動確認的目標格套進狀態機；同格視為無操作，其餘非法階段丟例外。
// requireDiceMatch：CV 路徑要求與骰子一致，避免誤判被當成「繞一圈」而多領過起點獎勵。
export function applyDetectedMove(state: any, tile: any, ctx: any, { requireDiceMatch = false } = {}) {
  if (state.phase !== PHASE.MOVING) {
    throw new Error(`illegal transition: cannot apply move in ${state.phase}`);
  }
  const player = state.players[state.turnIndex];
  if (tile === player.position) return state;
  if (requireDiceMatch && !isDiceMatch(state, tile, ctx)) {
    throw new Error(`cv tile mismatch: expected ${(player.position + state.dice) % ctx.board.tiles.length}, got ${tile}`);
  }
  const size = ctx.board.tiles.length;
  const steps = ((tile - player.position) % size + size) % size;
  const moved = movePlayer({ ...state, dice: steps }, ctx.config);
  return triggerTile(moved, ctx);
}
