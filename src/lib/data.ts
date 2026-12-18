// 單一 JSON 讀取層：所有遊戲資料由 src/data/*.json 用 import 讀取。
// 程式碼與測試不得再自行 readFileSync 讀資料檔；改平衡只動 JSON。
import configJson from "../data/config.json";
import boardJson from "../data/board.json";
import questionsJson from "../data/questions.json";
import videosJson from "../data/videos.json";
import cardsJson from "../data/cards.json";
import crisesJson from "../data/crises.json";
import visionJson from "../data/vision.json";
import fixtureJson from "../data/fixture.json";
import fixtureDetectionJson from "../data/fixture-detection.json";
import arucoMarkersJson from "../data/aruco-markers.json";
import type { Card, Crisis, Question, Tile, Video } from "./types";

// JSON 推導出的字面型別沒有字串索引簽章；在此補上資料契約允許的索引。
export const config = configJson as typeof configJson & { questionReward: Record<string, number> };
export const arucoMarkers = arucoMarkersJson as typeof arucoMarkersJson & {
  patterns: Record<string, number[][]>;
};

export const board = boardJson as unknown as { size: number; tiles: Tile[] };
export const questions = questionsJson as unknown as { questions: Question[] };
export const videos = videosJson as unknown as { videos: Video[] };
export const cards = cardsJson as unknown as { cards: Card[] };
export const crises = crisesJson as unknown as { crises: Crisis[] };
export const vision = visionJson;
export const fixture = fixtureJson;
export const fixtureDetection = fixtureDetectionJson;
