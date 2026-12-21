"use client";

import { useRef, useState } from "react";
import type { GameContext, GameState, Tile } from "../lib/types";
import { TILE_ICONS, playerNumber, ringCell } from "../lib/ui";
import { chipIslandSrc } from "../lib/art";
import { BOARD_MAP } from "../lib/board-map";
import BoardDirectionArrows from "./BoardDirectionArrows";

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

// 單一格位熱區：整張棋盤地圖由父層以背景圖呈現，本格只負責命中、焦點與覆蓋層
// （sr-only 名稱、副標、玩家棋子）；底圖載入失敗時退回型別色＋圖示＋可見名稱。
function TileCell({
  tile, sub, here, enabled, onSelect, onKeyDown, registerRef, bgFailed, rectStyle,
}: {
  tile: Tile;
  sub: string;
  here: GameState["players"];
  enabled: boolean;
  onSelect: (index: number) => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => void;
  registerRef: (element: HTMLDivElement | null) => void;
  bgFailed: boolean;
  /** 以原圖格矩形比例換算的絕對定位（%）；底圖失敗時為 undefined，改回格網定位。 */
  rectStyle?: React.CSSProperties;
}) {
  const showArt = !bgFailed;
  return (
    <div
      className={`cell tile tile-${tile.type}${showArt ? " has-art" : ""}`}
      data-index={tile.index}
      role="button"
      tabIndex={enabled ? 0 : -1}
      aria-label={`移動到${tile.name}，格位 ${tile.index}${sub ? `，${sub}` : ""}`}
      aria-disabled={!enabled}
      ref={registerRef}
      style={rectStyle}
      onClick={() => enabled && onSelect(tile.index)}
      onKeyDown={onKeyDown}
    >
      {showArt ? (
        <span className="label sr-only">{tile.name}</span>
      ) : (
        <>
          <span className="tile-icon" aria-hidden="true">{TILE_ICONS[tile.type] ?? "·"}</span>
          <span className="label">{tile.name}</span>
        </>
      )}
      {sub && <span className="sub">{sub}</span>}
      {here.length > 0 && (
        <div className="pieces">
          {here.map((player) => (
            <span className={`piece-dot piece-${player.id}`} key={player.id} title={player.name}>
              {playerNumber(player.id)}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Board({ board, players, enabled, questionReward, onSelect }: BoardProps) {
  const cells = useRef(new Map<number, HTMLDivElement>());
  const [bgFailed, setBgFailed] = useState(false);
  const side = board.size;
  const byCell = new Map(
    board.tiles.map((tile) => {
      const { row, col } = ringCell(tile.index, side);
      return [`${row}-${col}`, tile];
    })
  );

  // 熱區位置依原圖逐格矩形比例（格寬不均時與底圖對齊；底圖失敗退回等寬格網）。
  const [bx0, by0, bx1, by1] = BOARD_MAP.boardRect;
  const bw = bx1 - bx0;
  const bh = by1 - by0;
  function rectStyleFor(index: number): React.CSSProperties | undefined {
    if (bgFailed) return undefined;
    const rect = BOARD_MAP.cellRects[String(index)];
    if (!rect) return undefined;
    const [cx0, cy0, cx1, cy1] = rect;
    // 底圖以 inset: var(--sp-2) 內縮；熱區以同一內縮區（容器寬高扣除兩側 padding）為基準換算。
    // 直接以 calc 寫入 left/top/width/height，避免百分比基準（容器含 padding）造成偏移。
    const fx0 = (cx0 - bx0) / bw;
    const fy0 = (cy0 - by0) / bh;
    const fw = (cx1 - cx0) / bw;
    const fh = (cy1 - cy0) / bh;
    return {
      position: "absolute",
      left: `calc(var(--sp-2) + (100% - 2 * var(--sp-2)) * ${fx0})`,
      top: `calc(var(--sp-2) + (100% - 2 * var(--sp-2)) * ${fy0})`,
      width: `calc((100% - 2 * var(--sp-2)) * ${fw})`,
      height: `calc((100% - 2 * var(--sp-2)) * ${fh})`,
    };
  }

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
      className={`board${bgFailed ? "" : " board-map-bg"}`}
      aria-label="棋盤"
      data-side={side}
      style={{ "--board-side": side } as React.CSSProperties}
    >
      {!bgFailed && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="board-map-img" src={BOARD_MAP.webPath} alt="" aria-hidden="true" onError={() => setBgFailed(true)} />
      )}
      {!bgFailed && (
        <>
          {/* 起點下方箭頭：唯一的箭頭，指向左邊（沿底邊往左走的第一步）。 */}
          <BoardDirectionArrows className="board-direction board-map-direction" />
          <span className="sr-only">
            前進方向：從右下起點沿底邊向左，沿左側向上、頂邊向右、右側向下回到起點。
          </span>
        </>
      )}
      {Array.from({ length: side }, (_, row) =>
        Array.from({ length: side }, (_, col) => {
          const tile = byCell.get(`${row}-${col}`);
          if (!tile) {
            // 中央 4×4：僅左上角放大型插畫並 span 佔滿，其餘中央格不渲染（避免佔位錯位）。
            if (row === 1 && col === 1) {
              return (
                <div className="cell center center-hero" key="center-hero" aria-label="AI 通識教育棋盤中央">
                  {bgFailed && (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={chipIslandSrc} alt="AI 晶片島：資料中心、綠能、圖書館與六大 AI 主題" />
                    </>
                  )}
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
            <TileCell
              key={tile.index}
              bgFailed={bgFailed}
              rectStyle={rectStyleFor(tile.index)}
              tile={tile}
              sub={sub}
              here={here}
              enabled={enabled}
              onSelect={onSelect}
              registerRef={(element) => {
                if (element) cells.current.set(tile.index, element);
                else cells.current.delete(tile.index);
              }}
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
            />
          );
        })
      )}
    </div>
  );
}
