// 原創插圖與角色資產：母版在 src/assets/，以 import 靜態 URL 引用（單一份、型別安全）。
// Next 靜態 import 回傳 StaticImageData，以 .src 取 URL 字串。
import chipIsland from "../assets/ai-chip-island.svg";
import engineer from "../assets/characters/engineer.svg";
import designer from "../assets/characters/designer.svg";
import reporter from "../assets/characters/reporter.svg";
import student from "../assets/characters/student.svg";
import robot from "../assets/characters/robot.svg";
import type { Card } from "./types";

export const chipIslandSrc: string = chipIsland.src;

export const characterArt: Record<Card["art"], string> = {
  engineer: engineer.src,
  designer: designer.src,
  reporter: reporter.src,
  student: student.src,
  robot: robot.src,
};

// 玩家序號 → 角色圖（1 工程師、2 設計師、3 記者、4 學生）
export const playerArt: string[] = [
  engineer.src,
  designer.src,
  reporter.src,
  student.src,
];
