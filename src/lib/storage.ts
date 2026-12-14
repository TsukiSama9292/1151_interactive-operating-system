// localStorage 存檔：主存檔與撤回快照各自版本化；schema 不符直接丟棄，不修半損狀態。
// 人數邊界與格位邊界由 config/board 派生（呼叫端傳入），不在此硬編。
import {
  parseQualityPreference, serializeQualityPreference, type QualityPreference,
} from "./board-quality";

const KEY = "monopoly-ai-save-v2";
const UNDO_KEY = "monopoly-ai-undo-v2";
const QUALITY_KEY = "monopoly-ai-quality-v1";

const PHASES = new Set(["WAIT_ROLL", "MOVING", "TRIGGER_TILE", "QUIZ", "CARD", "GAME_OVER"]);

export function save(state: any) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { _board: _ignored, ...rest } = state; // 顯示層資料不進存檔
    localStorage.setItem(KEY, JSON.stringify({ ...rest, savedAt: Date.now() }));
  } catch (e) {
    console.warn("存檔失敗", e);
  }
}

// 撤回快照與主存檔分開存放：主存檔 schema 不變，快照可獨立驗證／丟棄。
export function saveUndo(stack: any[]) {
  try {
    localStorage.setItem(UNDO_KEY, JSON.stringify(stack));
  } catch (e) {
    console.warn("撤回快照存檔失敗", e);
  }
}

export function clearUndo() {
  localStorage.removeItem(UNDO_KEY);
}

// 畫質偏好與遊戲存檔分離（清除存檔不重置畫質）；讀不到或格式不符回 auto。
export function loadQualityPreference(): QualityPreference {
  try {
    return parseQualityPreference(localStorage.getItem(QUALITY_KEY));
  } catch {
    return "auto";
  }
}

export function saveQualityPreference(preference: QualityPreference) {
  try {
    localStorage.setItem(QUALITY_KEY, serializeQualityPreference(preference));
  } catch (e) {
    console.warn("畫質設定儲存失敗", e);
  }
}

export function loadUndo(config?: any, boardSize?: number) {
  try {
    const raw = localStorage.getItem(UNDO_KEY);
    if (!raw) return [];
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    const valid = data.filter((snapshot: any) => isValid(snapshot, config, boardSize));
    const limit = config?.undoDepth;
    return typeof limit === "number" ? valid.slice(-limit) : valid;
  } catch {
    return [];
  }
}

export function load(config?: any, boardSize?: number) {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!isValid(data, config, boardSize)) {
      console.warn("存檔 schema 不符，丟棄舊存檔");
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

function isValid(d: any, config?: any, boardSize?: number) {
  if (!d || !Array.isArray(d.players)) return false;
  // 舊存檔含職業名稱（工程師／設計師／記者／學生）不再相容：玩家一律以編號稱呼。
  if (d.players.some((p: any) => /工程師|設計師|記者|學生/.test(String(p?.name ?? "")))) return false;
  const minPlayers = config?.playersMin ?? 2;
  const maxPlayers = config?.playersMax ?? 4;
  if (d.players.length < minPlayers || d.players.length > maxPlayers) return false;
  for (const p of d.players) {
    if (typeof p.id !== "string" || typeof p.name !== "string") return false;
    if (!Number.isInteger(p.gpu) || p.gpu < 0) return false;
    if (!Number.isInteger(p.position) || p.position < 0) return false;
    if (typeof boardSize === "number" && p.position >= boardSize) return false;
    if (!Number.isInteger(p.skipTurns) || p.skipTurns < 0) return false;
    if (!p.stats || typeof p.stats !== "object") return false;
    if (!Number.isInteger(p.stats.correct) || !Number.isInteger(p.stats.wrong)) return false;
    if (!p.stats.topics || typeof p.stats.topics !== "object") return false;
    if (!Array.isArray(p.stats.wrongIds)) return false;
    if (!Array.isArray(p.stats.attempts)) return false;
    for (const a of p.stats.attempts) {
      if (!a || typeof a.questionId !== "string" || typeof a.given !== "string" || typeof a.correct !== "boolean") return false;
    }
  }
  if (typeof d.phase !== "string" || !PHASES.has(d.phase)) return false;
  // 銀行制：bank 必存；有 config 時驗證「玩家總和 + 銀行 = 總量」的不變式。
  if (!Number.isInteger(d.bank) || d.bank < 0) return false;
  if (typeof config?.gpuTotal === "number") {
    const held = d.players.reduce((sum: number, p: any) => sum + p.gpu, 0);
    if (held + d.bank !== config.gpuTotal) return false;
  }
  if (d.pending !== null && d.pending !== undefined) {
    if (typeof d.pending !== "object") return false;
    if (d.pending.kind === "quiz" && !d.pending.question) return false;
    if (d.pending.kind === "card" && !d.pending.card) return false;
  }
  if (d.banner !== null && d.banner !== undefined && typeof d.banner !== "string") return false;
  if (!Array.isArray(d.log) || !d.log.every((x: any) => typeof x === "string")) return false;
  if (!Array.isArray(d.winnerIds) || !d.winnerIds.every((x: any) => typeof x === "string")) return false;
  if (!Number.isInteger(d.dice) || d.dice < 0) return false;
  return (
    Number.isInteger(d.turnIndex) &&
    d.turnIndex >= 0 &&
    d.turnIndex < d.players.length &&
    Number.isInteger(d.turnSeq) &&
    d.turnSeq >= 0 &&
    typeof d.rngSeed === "number" &&
    typeof d.rngIndex === "number" &&
    Array.isArray(d.usedQuestions) &&
    d.deckState &&
    Array.isArray(d.deckState.chance) &&
    Array.isArray(d.deckState.fate) &&
    typeof d.boardSize === "number" &&
    typeof d.rerolledThisTurn === "boolean"
  );
}

export function clear() {
  // 同時清掉 v1 舊 key，避免舊存檔殘留誤導（讀取只認 v2，v1 不遷移）。
  localStorage.removeItem(KEY);
  localStorage.removeItem("monopoly-ai-save-v1");
  clearUndo();
}
