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

export interface CardEffect {
  gpu?: number;
  risk?: number;
}

export interface CardOutcome {
  /** 相對權重（正整數，同一選項的權重和為 100）。 */
  weight: number;
  effect: CardEffect;
  outcome: string;
}

export interface CardOption {
  id: "A" | "B" | "C";
  label: string;
  outcomes: CardOutcome[];
}

export interface CardRoll {
  optionId: string;
  label: string;
  outcomeIndex: number;
  effect: CardEffect;
  outcome: string;
}

export interface CardReveal {
  facts: string;
  context: string;
  lesson: string;
  discussion: string;
  sources: { name: string; url: string; date: string }[];
}

export interface Card {
  id: string;
  deck: "chance" | "fate";
  status: "active" | "reserve";
  year: number | "evergreen";
  topic: string;
  title: string;
  meme: string;
  scenario: string;
  imageId: string | null;
  factLevels: ("verified" | "meme" | "unsettled" | "ai-generated")[];
  options: CardOption[];
  reveal: CardReveal;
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
  choices: { cardId: string; optionId: string; gpu: number; risk: number }[];
  crises: { total: number; success: number };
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
  | { kind: "crisis"; crisis: Crisis; triggerCardId: string }
  | null;

export interface CrisisOption {
  id: string;
  label: string;
  correct: boolean;
  outcome: string;
}

export interface Crisis {
  id: string;
  title: string;
  scenario: string;
  relatedCardIds: string[];
  imageId: string | null;
  lesson: string;
  options: CrisisOption[];
}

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
  sharedRisk: number;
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
  deckState: { chance: string[]; fate: string[]; crisis: string[] };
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
  sharedRiskMax: number;
  crisisSuccessGpu: number;
  crisisFailureGpu: number;
  crisisFailureRisk: number;
  cardGpuMin: number;
  cardGpuMax: number;
  cardRiskMin: number;
  cardRiskMax: number;
}

export interface GameContext {
  config: GameConfig;
  board: { size: number; tiles: Tile[] };
  questions: { questions: Question[] };
  cards: { cards: Card[] };
  crises: { crises: Crisis[] };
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
