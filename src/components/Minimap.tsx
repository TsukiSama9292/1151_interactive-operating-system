"use client";

import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { createBoardSpace, minimapLayout, type MinimapCell } from "../lib/board-space";
import { PIECE_SPECS } from "../lib/player-piece";
import { TILE_ICONS } from "../lib/ui";
import type { GameContext, GameState } from "../lib/types";
import { boardTileThumbSrc } from "../lib/board-map";

interface MinimapProps {
  board: GameContext["board"];
  players: GameState["players"];
  turnIndex: number;
  /** 目前可移動的骰子落點；不在移動階段時為 null。 */
  moveTarget: number | null;
  onInspect: (index: number) => void;
  onMove: (index: number) => void;
  onClose?: () => void;
}

type Direction = "up" | "down" | "left" | "right";

// 方向鍵的空間導覽：先找該方向最近的列／欄，再取垂直距離最近的一格。
function neighborOf(cells: MinimapCell[], current: MinimapCell, direction: Direction): MinimapCell | null {
  const candidates = cells.filter((cell) => {
    if (cell.index === current.index) return false;
    if (direction === "up") return cell.row < current.row;
    if (direction === "down") return cell.row > current.row;
    if (direction === "left") return cell.col < current.col;
    return cell.col > current.col;
  });
  if (candidates.length === 0) return null;
  const primary = (cell: MinimapCell) =>
    direction === "left" || direction === "right"
      ? Math.abs(cell.col - current.col)
      : Math.abs(cell.row - current.row);
  const secondary = (cell: MinimapCell) =>
    direction === "left" || direction === "right"
      ? Math.abs(cell.row - current.row)
      : Math.abs(cell.col - current.col);
  return [...candidates].sort((a, b) => primary(a) - primary(b) || secondary(a) - secondary(b))[0] ?? null;
}

// 小地圖單格：有登記插畫時以插畫覆蓋格面（格名在 aria-label、編號與棋子浮在圖上）；
// 載入失敗退回型別圖示。
function MiniCell({
  cell, tileName, here, players, currentPlayerId, isCurrent, isMoveTarget, tabIndex,
  registerRef, onFocus, onClick,
}: {
  cell: MinimapCell;
  tileName: string;
  here: GameState["players"];
  players: GameState["players"];
  currentPlayerId: string | undefined;
  isCurrent: boolean;
  isMoveTarget: boolean;
  tabIndex: number;
  registerRef: (node: HTMLButtonElement | null) => void;
  onFocus: () => void;
  onClick: () => void;
}) {
  const thumbSrc = boardTileThumbSrc(cell.index);
  const art = thumbSrc ? { path: thumbSrc } : null;
  const [artFailed, setArtFailed] = useState(false);
  const showArt = art !== null && !artFailed;
  const names = here.map((player) => player.name).join("、");
  return (
    <button
      ref={registerRef}
      type="button"
      data-index={cell.index}
      tabIndex={tabIndex}
      className={`mini-cell tile-${cell.type}${isCurrent ? " current" : ""}`}
      style={{ gridRow: cell.row + 1, gridColumn: cell.col + 1 }}
      aria-current={isCurrent ? "true" : undefined}
      aria-label={`檢視 ${tileName}，格位 ${cell.index}${names ? `，${names} 在此` : ""}${isMoveTarget ? "，按 Enter 移動代表物（骰子落點）" : ""}`}
      onFocus={onFocus}
      onClick={onClick}
    >
      {showArt ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          className="tile-art-img"
          src={art.path}
          alt=""
          aria-hidden="true"
          loading="lazy"
          onError={() => setArtFailed(true)}
        />
      ) : (
        <span className="mini-icon" aria-hidden="true">{TILE_ICONS[cell.type] ?? "·"}</span>
      )}
      <span className="mini-index" aria-hidden="true">{cell.index}</span>
      {here.length > 0 && (
        <span className="mini-pieces" aria-hidden="true">
          {here.map((player) => {
            const index = players.findIndex((item) => item.id === player.id);
            const spec = PIECE_SPECS[index];
            return (
              <span
                key={player.id}
                className={`mini-piece piece-${player.id}${player.id === currentPlayerId ? " current" : ""}`}
              >
                {spec?.number ?? index + 1}
              </span>
            );
          })}
        </span>
      )}
    </button>
  );
}

export default function Minimap({
  board, players, turnIndex, moveTarget, onInspect, onMove, onClose,
}: MinimapProps) {
  const space = useMemo(() => createBoardSpace(board), [board]);
  const cells = useMemo(() => minimapLayout(space), [space]);
  const buttons = useRef(new Map<number, HTMLButtonElement>());
  const [focusIndex, setFocusIndex] = useState(cells[0]?.index ?? 0);

  const currentPlayer = players[turnIndex];

  function activate(index: number) {
    onInspect(index);
    if (moveTarget === index) onMove(index);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>, cell: MinimapCell) {
    const directions: Record<string, Direction> = {
      ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
    };
    const direction = directions[event.key];
    if (!direction) return;
    event.preventDefault();
    const target = neighborOf(cells, cell, direction);
    if (!target) return;
    setFocusIndex(target.index);
    buttons.current.get(target.index)?.focus();
  }

  return (
    <section className="minimap" id="board-minimap" aria-label="棋盤小地圖">
      <div className="minimap-head">
        <p className="minimap-title">小地圖</p>
        {onClose && (
          <button
            className="btn ghost minimap-close"
            type="button"
            aria-label="收合小地圖"
            onClick={onClose}
          >
            收合
          </button>
        )}
      </div>
      <div className="minimap-grid" role="group" aria-label="以方向鍵選格，Enter 檢視" onKeyDown={(event) => {
        const index = Number((event.target as HTMLElement).dataset.index);
        const cell = cells.find((item) => item.index === index);
        if (cell) onKeyDown(event, cell);
      }}>
        {cells.map((cell) => {
          const here = players.filter((player) => player.position === cell.index);
          return (
            <MiniCell
              key={cell.index}
              cell={cell}
              tileName={space.byIndex[cell.index]?.name ?? `格位 ${cell.index}`}
              here={here}
              players={players}
              currentPlayerId={currentPlayer?.id}
              isCurrent={here.some((player) => player.id === currentPlayer?.id)}
              isMoveTarget={moveTarget === cell.index}
              tabIndex={focusIndex === cell.index ? 0 : -1}
              registerRef={(node) => {
                if (node) buttons.current.set(cell.index, node);
                else buttons.current.delete(cell.index);
              }}
              onFocus={() => setFocusIndex(cell.index)}
              onClick={() => activate(cell.index)}
            />
          );
        })}
      </div>
      <p className="minimap-hint">點格位檢視；只有骰子落點會移動。</p>
    </section>
  );
}
