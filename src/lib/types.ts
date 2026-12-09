// 遊戲資料型別：供 React 元件使用；核心純函式仍維持 any 介面（見工單 02）。
import type { Phase } from "./core";
export type TileType = "start" | "chance" | "fate" | "jail" | "quiz" | "event";
export interface Tile {
  index: number;
  type: TileType;
  name: string;
  level?: number;
  effect?: { gpu?: number; skipTurns?: number; goToJail?: boolean };
  knowledge?: string;
}

export interface Question {
  id: string;
  text: string;
  answers: string[];
  level: number;
  topic: string;
  explanation: string;
  sdg?: string;
}

export interface Card {
  id: string;
  title: string;
  meme: string;
  knowledge: string;
  deck: "chance" | "fate";
  art: "engineer" | "designer" | "reporter" | "student" | "robot";
  effect?: { gpu?: number; move?: number; skip?: number; reroll?: boolean };
}

export interface QuizAttempt {
  questionId: string;
  given: string;
  correct: boolean;
}

export interface PlayerStats {
  correct: number;
  wrong: number;
  topics: Record<string, number>;
  wrongIds: string[];
  attempts: QuizAttempt[];
}

export interface Player {
  id: string;
  name: string;
  gpu: number;
  position: number;
  skipTurns: number;
  stats: PlayerStats;
}

export type Pending =
  | { kind: "quiz"; question: Question; tileIndex?: number }
  | { kind: "card"; card: Card; deck: string }
  | null;

// 視覺辨識只回「哪個 ArUco ID 的棋子到了哪一格」，不含畫面或個資。
export interface DetectedTile {
  id: number;
  tile: number;
}

export type QuizPending = Extract<Pending, { kind: "quiz" }>;

export interface GameState {
  phase: Phase;
  players: Player[];
  turnIndex: number;
  dice: number;
  pending: Pending;
  banner: string | null;
  log: string[];
  winnerIds: string[];
  rerolledThisTurn: boolean;
  boardSize: number;
  rngSeed: number;
  rngIndex: number;
  usedQuestions: string[];
  deckState: { chance: string[]; fate: string[] };
  _board?: { tiles: Tile[] };
}

export interface GameConfig {
  initialGPU: number;
  diceSides: number;
  playersMin: number;
  playersMax: number;
  questionReward: Record<string, number>;
  wrongPenalty: number;
}

export interface GameContext {
  config: GameConfig;
  board: { size: number; tiles: Tile[] };
  questions: { questions: Question[] };
  cards: { cards: Card[] };
  vision: {
    dictionary: string;
    cornerIds: number[];
    playerIds: number[];
    cornerReference: number[][];
    boardOrigin: number[];
    cell: number;
    size?: number;
    minStableFrames: number;
  };
}
