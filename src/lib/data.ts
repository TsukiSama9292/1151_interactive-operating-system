// 單一 JSON 讀取層：所有遊戲資料由 src/data/*.json 用 import 讀取。
// 程式碼與測試不得再自行 readFileSync 讀資料檔；改平衡只動 JSON。
import configJson from "../data/config.json";
import boardJson from "../data/board.json";
import questionsJson from "../data/questions.json";
import cardsJson from "../data/cards.json";
import visionJson from "../data/vision.json";
import fixtureJson from "../data/fixture.json";
import fixtureDetectionJson from "../data/fixture-detection.json";
import arucoMarkersJson from "../data/aruco-markers.json";

// JSON 推導出的字面型別沒有字串索引簽章；在此補上資料契約允許的索引。
export const config = configJson as typeof configJson & { questionReward: Record<string, number> };
export const arucoMarkers = arucoMarkersJson as typeof arucoMarkersJson & {
  patterns: Record<string, number[][]>;
};

export const board = boardJson;
export const questions = questionsJson;
export const cards = cardsJson;
export const vision = visionJson;
export const fixture = fixtureJson;
export const fixtureDetection = fixtureDetectionJson;
