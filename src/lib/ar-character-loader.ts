// Demo 名人公仔的非同步載入流程（與 WebGL renderer 解耦，可單元測試）：
// 成功才隱藏程序化探險員、把 GLB 貼上底座並調整頭頂徽章高度；
// 場景已 dispose 時立刻釋放剛載入的模型；缺檔或壞檔時保留探險員。
import type { Object3D } from "three";
import type { ArCharacterSpec } from "./ar-characters";

export interface CharacterLoadHooks {
  loadAsync(url: string): Promise<{ scene: Object3D }>;
  isDisposed(): boolean;
  dispose(root: Object3D): void;
  normalize(root: Object3D, fit: number): void;
  enableShadows(root: Object3D): void;
  track(root: Object3D): void;
  /** 模型腳底落點：玩家色底座頂面。 */
  seatY: number;
  /** 頭頂徽章與模型最高點的留白。 */
  badgeGap: number;
}

export type CharacterLoadResult = "loaded" | "fallback" | "disposed";

export async function loadCharacterInto(
  hooks: CharacterLoadHooks,
  character: ArCharacterSpec,
  url: string,
  explorer: Object3D,
  group: Object3D,
  badge: Object3D | null
): Promise<CharacterLoadResult> {
  try {
    const gltf = await hooks.loadAsync(url);
    if (hooks.isDisposed()) {
      hooks.dispose(gltf.scene);
      return "disposed";
    }
    hooks.normalize(gltf.scene, character.fit);
    hooks.enableShadows(gltf.scene);
    gltf.scene.position.y = hooks.seatY;
    hooks.track(gltf.scene);
    explorer.visible = false;
    group.add(gltf.scene);
    if (badge) badge.position.y = hooks.seatY + character.fit + hooks.badgeGap;
    return "loaded";
  } catch {
    // 未放入 demo 模型（例如新 clone／CI）或檔案損毀：沿用程序化探險員。
    return "fallback";
  }
}
