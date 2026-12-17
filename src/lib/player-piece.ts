// 玩家代表物規格 — 純資料，不碰 WebGL／DOM。
// 數位代表物與列印方塊共用：四色以設計 token 名稱表示，模組內不寫死色值。
export type PieceBaseShape = "square" | "circle" | "hex" | "diamond";
/** 迷你 AI 探險員的頭飾造型（工單 10）：數位代表物專用，與實體方塊底座互相呼應。 */
export type ExplorerHeadgear = "antenna" | "dome" | "cone-hat" | "crystal";

export interface PieceSpec {
  index: number;
  number: number;
  colorToken: string;
  /** 無障礙與列印素材用的顏色名稱；實際色值只在 tokens.css。 */
  colorLabel: string;
  inkToken: string;
  baseShape: PieceBaseShape;
  baseLabel: string;
  headgear: ExplorerHeadgear;
}

export const PIECE_SPECS: readonly PieceSpec[] = Object.freeze([
  {
    index: 0,
    number: 1,
    colorToken: "--piece-1",
    colorLabel: "電光粉",
    inkToken: "--piece-ink-1",
    baseShape: "square",
    baseLabel: "方座",
    headgear: "antenna",
  },
  {
    index: 1,
    number: 2,
    colorToken: "--piece-2",
    colorLabel: "霓青",
    inkToken: "--piece-ink-2",
    baseShape: "circle",
    baseLabel: "圓座",
    headgear: "dome",
  },
  {
    index: 2,
    number: 3,
    colorToken: "--piece-3",
    colorLabel: "螢光黃綠",
    inkToken: "--piece-ink-3",
    baseShape: "hex",
    baseLabel: "六角座",
    headgear: "cone-hat",
  },
  {
    index: 3,
    number: 4,
    colorToken: "--piece-4",
    colorLabel: "電紫",
    inkToken: "--piece-ink-4",
    baseShape: "diamond",
    baseLabel: "菱座",
    headgear: "crystal",
  },
]);

// playerIndex 為 0 基索引（與 state.players 陣列一致），不是玩家編號。
export function pieceSpecFor(playerIndex: number): PieceSpec {
  const spec = PIECE_SPECS[playerIndex];
  if (!spec) throw new Error(`player index ${playerIndex} has no piece spec (0..${PIECE_SPECS.length - 1})`);
  return spec;
}

