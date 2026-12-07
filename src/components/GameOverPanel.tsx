"use client";

import { rankPlayers } from "../lib/core";
import type { GameState } from "../lib/types";
import { useDialogFocus } from "./useDialogFocus";

interface GameOverPanelProps {
  state: GameState;
  onClose: () => void;
}

export default function GameOverPanel({ state, onClose }: GameOverPanelProps) {
  const ranking = rankPlayers(state);
  const dialog = useDialogFocus();
  return (
    <div className="modal">
      <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="over-title" ref={dialog}>
        <h2 id="over-title">遊戲結束</h2>
        <ol className="log">
          {ranking.map((row: { ids: string[]; name: string; gpu: number }, index: number) => (
            <li key={row.ids.join(",")}>
              {index + 1}. {row.name} — {row.gpu} GPU（{state.winnerIds.includes(row.ids[0]) ? "🏆" : ""}）
            </li>
          ))}
        </ol>
        <div className="modal-actions">
          <button className="btn primary" type="button" onClick={onClose}>查看棋盤</button>
        </div>
      </div>
    </div>
  );
}
