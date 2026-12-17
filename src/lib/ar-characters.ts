// Demo 專用：玩家 1–4 的 AR 名人公仔規格（來自 AR_quartet.zip，模型授權未釐清）。
// 路徑集中在 src/data/ar-characters.json，瀏覽器 URL 走 assets.ts 的 publicUrl；
// GLB 放在 public/assets/models/ar-characters/ 並由 .gitignore 排除、不進版控，
// 因此刻意不列入 assets.json（該 manifest 只收 CC0 且要求檔案隨 repo 存在）。
// 缺檔或載入失敗時，board-scene 沿用程序化探險員，遊戲不受影響。
import specs from "../data/ar-characters.json";
import { publicUrl } from "./assets";

export interface ArCharacterSpec {
  /** 0 基玩家索引，對應玩家編號 1–4（與 state.players 陣列一致）。 */
  playerIndex: number;
  /** 角色辨識名稱（授權清單與除錯用，不顯示在遊戲 HUD）。 */
  name: string;
  /** repo 相對路徑（public/…）；執行期 URL 由 publicUrl 轉換。 */
  path: string;
  /** 正規化時等比縮放的最大邊長（世界單位）；正立人形模型即身高，正面朝 +z、腳底在 y=0。 */
  fit: number;
}

export const AR_CHARACTERS: readonly ArCharacterSpec[] = Object.freeze(
  specs.characters.map((character) => Object.freeze({ ...character }))
);

const byPlayer = new Map(AR_CHARACTERS.map((character) => [character.playerIndex, character]));

export function arCharacterFor(playerIndex: number): ArCharacterSpec | undefined {
  return byPlayer.get(playerIndex);
}

export function arCharacterUrl(character: ArCharacterSpec): string {
  return publicUrl(character.path);
}
