// 遊戲資料型別：供 React 元件使用；核心純函式仍維持 any 介面（見工單 02）。
import type { Phase } from "./core";
export interface Tile {
  index: number;
  type: string;
  name: string;
  price?: number;
  toll?: number;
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
  deck: string;
  effect?: Record<string, unknown>;
}

export interface PlayerStats {
  correct: number;
  wrong: number;
  topics: Record<string, number>;
  wrongIds: string[];
}

export interface Player {
  id: string;
  name: string;
  gpu: number;
  position: number;
  skipTurns: number;
  stations: number[];
  stats: PlayerStats;
  lastQuizCorrect: boolean | null;
}

export type Pending =
  | { kind: "quiz"; question: Question; bonus?: { bonus: number; penalty: number }; fromCard?: string; hint?: string; tileIndex?: number }
  | { kind: "card"; card: Card; deck: string }
  | { kind: "station"; tile: Tile; ownerId: string | null; canBuy: boolean; toll: number; canPay: boolean }
  | null;

// 視覺辨識只回「哪個 ArUco ID 的棋子到了哪一格」，不含畫面或個資。
export interface DetectedTile {
  id: number;
  tile: number;
}

export type QuizPending = Extract<Pending, { kind: "quiz" }>;
export type StationPending = Extract<Pending, { kind: "station" }>;

export interface GameState {
  phase: Phase;
  players: Player[];
  turnIndex: number;
  dice: number;
  pending: Pending;
  banner: string | null;
  log: string[];
  winnerIds: string[];
  hintUsed: boolean;
  boardSize: number;
  rngSeed: number;
  rngIndex: number;
  usedQuestions: string[];
  deckState: { chance: string[]; fate: string[] };
  _board?: { tiles: Tile[] };
}

export interface GameConfig {
  initialGPU: number;
  passStartGPU: number;
  diceSides: number;
  playersMin: number;
  playersMax: number;
  questionReward: Record<string, number>;
  wrongPenalty: number;
  stationPriceMin: number;
  stationPriceMax: number;
  tollMin: number;
  tollMax: number;
  tollMultiplierCorrect: number;
  tollMultiplierWrong: number;
  sellRatio: number;
  chargeRestTurns: number;
  chargeBonusGPU: number;
  hintRewardRatio: number;
  maxTileTriggerDepth: number;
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
    minStableFrames: number;
  };
}
