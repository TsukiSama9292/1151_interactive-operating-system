"use client";

import { useRef } from "react";
import type { GameContext, GameState, Tile, TileType } from "../lib/types";
import { ringCell } from "../lib/ui";
import { chipIslandSrc, playerArt } from "../lib/art";

interface BoardProps {
  board: GameContext["board"];
  players: GameState["players"];
  enabled: boolean;
  questionReward?: Record<string, number>;
  onSelect: (index: number) => void;
}

// 格位輔助標籤：圖示＋文字＋數值，不只用顏色傳達資訊。獎勵讀 config 對照表，不推定 level。
function tileSub(tile: Tile, rewards?: Record<string, number>): string {
  if (tile.type === "quiz") {
    const r = tile.level !== undefined ? rewards?.[String(tile.level)] : undefined;
    return r !== undefined ? `+${r} GPU` : `難度 ${tile.level ?? 1}`;
  }
  if (tile.type === "event") {
    const e = tile.effect ?? {};
    if (e.goToJail) return "入監";
    if (e.skipTurns) return `暫停 ${e.skipTurns} 回合`;
    if (typeof e.gpu === "number") return `${e.gpu > 0 ? "+" : ""}${e.gpu} GPU`;
    return "";
  }
  if (tile.type === "start") return "起點";
  if (tile.type === "jail") return "停留無事";
  return "";
}

const tileIcon: Record<TileType, string> = {
  start: "🏁",
  quiz: "❓",
  event: "⚡",
  chance: "🎲",
  fate: "🔮",
  jail: "🔒",
};

export default function Board({ board, players, enabled, questionReward, onSelect }: BoardProps) {
  const cells = useRef(new Map<number, HTMLDivElement>());
  const side = board.size;
  const byCell = new Map(
    board.tiles.map((tile) => {
      const { row, col } = ringCell(tile.index, side);
      return [`${row}-${col}`, tile];
    })
  );

  // 螢幕方向巡覽：依 (row, col) 反查鄰格，邊緣外無目標時不移動。
  function focusNeighbor(tile: Tile, key: string) {
    const { row, col } = ringCell(tile.index, side);
    const dr = key === "ArrowDown" ? 1 : key === "ArrowUp" ? -1 : 0;
    const dc = key === "ArrowRight" ? 1 : key === "ArrowLeft" ? -1 : 0;
    if (dr === 0 && dc === 0) return;
    const target = byCell.get(`${row + dr}-${col + dc}`);
    if (target) cells.current.get(target.index)?.focus();
  }

  return (
    <div
      className="board"
      aria-label="棋盤"
      data-side={side}
      style={{ "--board-side": side } as React.CSSProperties}
    >
      {Array.from({ length: side }, (_, row) =>
        Array.from({ length: side }, (_, col) => {
          const tile = byCell.get(`${row}-${col}`);
          if (!tile) {
            // 中央 4×4：僅左上角放大型插畫並 span 佔滿，其餘中央格不渲染（避免佔位錯位）。
            if (row === 1 && col === 1) {
              return (
                <div className="cell center center-hero" key="center-hero" aria-label="AI 晶片島">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={chipIslandSrc} alt="AI 晶片島：資料中心、綠能、圖書館與六大 AI 主題" />
                </div>
              );
            }
            if (row >= 1 && row <= side - 2 && col >= 1 && col <= side - 2) return null;
            return (
              <div className="cell center" key={`${row}-${col}`} aria-hidden="true" />
            );
          }
          const here = players.filter((player) => player.position === tile.index);
          const sub = tileSub(tile, questionReward);
          return (
            <div
              className={`cell tile tile-${tile.type}`}
              key={tile.index}
              data-index={tile.index}
              role="button"
              tabIndex={enabled ? 0 : -1}
              aria-label={`移動到${tile.name}，格位 ${tile.index}${sub ? `，${sub}` : ""}`}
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
                if (event.key.startsWith("Arrow")) {
                  event.preventDefault();
                  focusNeighbor(tile, event.key);
                }
              }}
            >
              <span className="tile-icon" aria-hidden="true">{tileIcon[tile.type] ?? "·"}</span>
              <span className="label">{tile.name}</span>
              {sub && <span className="sub">{sub}</span>}
              {here.length > 0 && (
                <div className="tokens">
                  {here.map((player) => {
                    const idx = Number(player.id.replace("p", "")) - 1;
                    const art = playerArt[idx];
                    return art ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        className="token-img"
                        key={player.id}
                        src={art}
                        alt={player.name}
                        title={player.name}
                      />
                    ) : (
                      <span className={`token token-${player.id}`} key={player.id} title={player.name}>
                        {player.name.slice(0, 1)}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
