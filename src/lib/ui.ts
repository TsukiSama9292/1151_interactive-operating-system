// 介面純函式：棋盤格子座標、答案正規化與標籤（不碰 DOM）。
import type { Question, TileType } from "./types";

// 格位型別圖示：2D 棋盤與小地圖共用，確保型別不只靠顏色傳達。
export const TILE_ICONS: Readonly<Record<TileType, string>> = Object.freeze({
  start: "🏁",
  quiz: "❓",
  event: "⚡",
  chance: "🎲",
  fate: "🔮",
  jail: "🔒",
});

// 外圈 index → (row, col)；邊長由 board.json 的 size 推得，不硬編遊戲數值。
// 方向與茶葉大富翁一致：index 0 在右下 GO，沿下邊往左 → 左邊往上 → 上邊往右 → 右邊往下。
// size=6 時四段各 5 格，共 20 格。
export function ringCell(index: number, size: number) {
  const side = size - 1;
  if (index <= side) return { row: side, col: side - index };
  if (index <= side * 2) return { row: side - (index - side), col: 0 };
  if (index <= side * 3) return { row: 0, col: index - side * 2 };
  return { row: index - side * 3, col: side };
}

// 答案比對：去除首尾空白、全形半形正規化、忽略大小寫與標點。
export function normalize(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/[，。！？、,.!?"「」]/g, "")
    .replace(/[Ａ-Ｚａ-ｚ０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0));
}

export function isCorrectAnswer(question: Question, value: string) {
  const given = normalize(value);
  return given.length > 0 && question.answers.some((answer) => normalize(answer) === given);
}

// 玩家序號：id 形狀 p1..p4；顯示與代表物配色共用，避免各處自行切割字串。
export function playerNumber(id: string) {
  return Number(id.replace(/^p/, ""));
}

const LEVELS: Record<number, string> = { 1: "基礎題", 2: "進階題", 3: "挑戰題" };
const TOPICS: Record<string, string> = {
  "ai-basics": "AI 基礎",
  genai: "生成式 AI",
  privacy: "資料隱私",
  copyright: "著作權",
  bias: "演算法偏見",
  sustainability: "AI 永續",
};

export const levelLabel = (level: number) => LEVELS[level] ?? `Level ${level}`;
export const topicLabel = (topic: string) => TOPICS[topic] ?? topic;

export interface DetectionSummary {
  markers: number;
  corners: number;
  cornerTotal: number;
  players: number;
}

// AR 面板的辨識摘要。每 100ms 更新一次，刻意不放在 aria-live 區，
// 避免螢幕閱讀器被高頻率訊息淹沒。角標總數由 vision.json 傳入，不硬編。
export function formatDetectionSummary(result: DetectionSummary | null | undefined) {
  if (!result || result.markers === 0) return "尚未辨識到標記";
  return `已辨識 ${result.markers} 個標記 · 角標 ${result.corners}/${result.cornerTotal} · 代表物 ${result.players}`;
}
