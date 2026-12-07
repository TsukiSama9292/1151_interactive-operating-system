// 介面純函式：棋盤格子座標、答案正規化與標籤（不碰 DOM）。
import type { Question } from "./types";

// 外圈 index → (row, col)；邊長由 board.json 的 size 推得，不硬編遊戲數值。
// size=7 時 side=6，四段各 6 格，共 24 格。
export function ringCell(index: number, size: number) {
  const side = size - 1;
  if (index <= side) return { row: side, col: index };
  if (index <= side * 2) return { row: side - (index - side), col: side };
  if (index <= side * 3) return { row: 0, col: side - (index - side * 2) };
  return { row: index - side * 3, col: 0 };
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
