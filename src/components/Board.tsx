"use client";

import { useRef } from "react";
import type { GameContext, GameState } from "../lib/types";
import { ringCell } from "../lib/ui";

interface BoardProps {
  board: GameContext["board"];
  players: GameState["players"];
  enabled: boolean;
  onSelect: (index: number) => void;
}

const arrowDelta = (key: string, side: number) =>
  ({ ArrowRight: 1, ArrowDown: side, ArrowLeft: -1, ArrowUp: -side })[key];

export default function Board({ board, players, enabled, onSelect }: BoardProps) {
  const cells = useRef(new Map<number, HTMLDivElement>());
  const side = board.size;
  const byCell = new Map(
    board.tiles.map((tile) => {
      const { row, col } = ringCell(tile.index, side);
      return [`${row}-${col}`, tile];
    })
  );
  const size = board.tiles.length;

  return (
    <div className="board" aria-label="棋盤">
      {Array.from({ length: side }, (_, row) =>
        Array.from({ length: side }, (_, col) => {
          const tile = byCell.get(`${row}-${col}`);
          if (!tile) {
            return (
              <div className="cell center" key={`${row}-${col}`} aria-hidden="true">
                <div className="center-mark">AI<br />通識</div>
              </div>
            );
          }
          const owner = players.find((player) => player.stations.includes(tile.index));
          const here = players.filter((player) => player.position === tile.index);
          return (
            <div
              className={`cell tile tile-${tile.type}${owner ? ` owned owned-${owner.id}` : ""}`}
              key={tile.index}
              data-index={tile.index}
              role="button"
              tabIndex={enabled ? 0 : -1}
              aria-label={`移動到${tile.name}，格位 ${tile.index}`}
              aria-disabled={!enabled}
              ref={(element) => {
                if (element) cells.current.set(tile.index, element);
                else cells.current.delete(tile.index);
              }}
              onClick={() => enabled && onSelect(tile.index)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  if (enabled) onSelect(tile.index);
                  return;
                }
                const delta = arrowDelta(event.key, side);
                if (delta !== undefined) {
                  event.preventDefault();
                  const next = ((tile.index + delta + size) % size + size) % size;
                  cells.current.get(next)?.focus();
                }
              }}
            >
              <span className="label">{tile.name}</span>
              {tile.price !== undefined && <span className="sub">{tile.price} GPU</span>}
              {here.length > 0 && (
                <div className="tokens">
                  {here.map((player) => (
                    <span className={`token token-${player.id}`} key={player.id} title={player.name}>
                      {player.name.slice(0, 1)}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
