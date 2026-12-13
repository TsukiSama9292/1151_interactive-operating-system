"use client";

import type { GameContext } from "../lib/types";

interface TileNavProps {
  board: GameContext["board"];
  enabled: boolean;
  onSelect: (index: number) => void;
}

// 3D 主視角的鍵盤／螢幕閱讀器替代路徑：視覺上隱藏，但仍是可聚焦的格位按鈕。
export default function TileNav({ board, enabled, onSelect }: TileNavProps) {
  return (
    <nav className="sr-only" aria-label="格位鍵盤選單">
      {board.tiles.map((tile) => (
        <button
          key={tile.index}
          type="button"
          disabled={!enabled}
          onClick={() => onSelect(tile.index)}
        >
          移動到{tile.name}，格位 {tile.index}
        </button>
      ))}
    </nav>
  );
}
