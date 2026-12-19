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

export interface QuestionOption {
  id: string;
  label: string;
}

export interface Question {
  id: string;
  kind: "choice";
  text: string;
  options: QuestionOption[];
  correctOptionId: string;
  level: number;
  topic: string;
  /** 作答前可展開的文字提示；搭配 videoId 觀看教學影片後使用。 */
  hint: string;
  explanation: string;
  sdg?: string;
  /** 對應 videos.json 的教學影片 id。 */
  videoId: string;
  source?: { name: string; url: string };
}

export interface Video {
  id: string;
  topic: string;
  title: string;
  description: string;
  youtubeId: string;
  startSeconds: number;
  endSeconds: number;
  timeRange: string;
  url: string;
}

/** 固定效果卡：只有 GPU 一項效果（值域由 config.cardGpuMin～cardGpuMax 約束）。 */
export interface CardEffect {
  gpu: number;
}

export interface Card {
  id: string;
  deck: "chance" | "fate";
  status: "active";
  topic: string;
  title: string;
  effect: CardEffect;
  explanation: string;
  imageId: string;
}

export interface QuizAttempt {
  questionId: string;
  given: string;
  // 玩家選的選項 id；直接看答案且未作答時可省略。
  optionId?: string;
  correct: boolean;
  // 直接看答案的共同判定：不計分，也不列入答對／答錯統計。
  revealed?: boolean;
}

// UI 送出的一次作答（含加碼選擇）；加碼是結算參數，不寫進存檔。
export interface QuizAnswer {
  correct: boolean;
  given: string;
  revealed: boolean;
  wager: boolean;
}

export interface PlayerStats {
  correct: number;
  wrong: number;
  topics: Record<string, number>;
  wrongIds: string[];
  attempts: QuizAttempt[];
  wagers: { double: number; correct: number; wrong: number };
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
  | { kind: "quiz"; question: Question; tileIndex?: number; hintUsed?: boolean }
  | { kind: "card"; card: Card; deck: string }
  | null;

// 視覺辨識只回「哪個 ArUco ID 的代表物到了哪一格」，不含畫面或個資。
export interface DetectedTile {
  id: number;
  tile: number;
}

export type QuizPending = Extract<Pending, { kind: "quiz" }>;

export interface GameState {
  phase: Phase;
  players: Player[];
  bank: number;
  turnIndex: number;
  turnSeq: number;
  dice: number;
  pending: Pending;
  banner: string | null;
  log: string[];
  winnerIds: string[];
  boardSize: number;
  rngSeed: number;
  rngIndex: number;
  usedQuestions: string[];
  deckState: { chance: string[]; fate: string[] };
  _board?: { tiles: Tile[] };
}

export interface GameConfig {
  gpuTotal: number;
  initialGPU: number;
  diceSides: number;
  playersMin: number;
  playersMax: number;
  questionReward: Record<string, number>;
  wrongPenalty: number;
  undoDepth: number;
  diceRollMs: number;
  walkStepMs: number;
  wagerMultiplier: number;
  cardGpuMin: number;
  cardGpuMax: number;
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
