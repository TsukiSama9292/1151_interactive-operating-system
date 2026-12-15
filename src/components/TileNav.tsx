"use client";

import type { GameContext } from "../lib/types";

interface TileNavProps {
  board: GameContext["board"];
  enabled: boolean;
  onSelect: (index: number) => void;
}

// 3D 主視角的鍵盤／螢幕閱讀器替代路徑：平時隱藏，任一按鈕取得焦點時展開選單
// 並顯示 focus ring（見 app.css 的 .tile-nav:focus-within），鍵盤使用者不需盲 Tab。
export default function TileNav({ board, enabled, onSelect }: TileNavProps) {
  return (
    <nav className="tile-nav" aria-label="格位鍵盤選單">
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
