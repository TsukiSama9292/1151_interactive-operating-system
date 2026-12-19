// localStorage 存檔：主存檔與撤回快照各自版本化；schema 不符直接丟棄，不修半損狀態。
// 人數邊界與格位邊界由 config/board 派生（呼叫端傳入），不在此硬編。
import {
  parseQualityPreference, serializeQualityPreference, type QualityPreference,
} from "./board-quality";

const KEY = "monopoly-ai-save-v4";
const UNDO_KEY = "monopoly-ai-undo-v4";
const LEGACY_SAVE_KEYS = ["monopoly-ai-save-v1", "monopoly-ai-save-v2", "monopoly-ai-save-v3"];
const LEGACY_UNDO_KEYS = ["monopoly-ai-undo-v1", "monopoly-ai-undo-v2", "monopoly-ai-undo-v3"];
const QUALITY_KEY = "monopoly-ai-quality-v1";

const PHASES = new Set(["WAIT_ROLL", "MOVING", "TRIGGER_TILE", "QUIZ", "CARD", "GAME_OVER"]);

// 舊版存檔與撤回都不遷移；讀不到 v4 時一併移除，避免殘留資料被誤認為可續玩。
function clearLegacyKeys() {
  for (const key of LEGACY_SAVE_KEYS) localStorage.removeItem(key);
  for (const key of LEGACY_UNDO_KEYS) localStorage.removeItem(key);
}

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
    if (!raw) {
      for (const key of LEGACY_UNDO_KEYS) localStorage.removeItem(key);
      return [];
    }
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
    if (!raw) {
      clearLegacyKeys();
      return null;
    }
    const data = JSON.parse(raw);
    if (!isValid(data, config, boardSize)) {
      console.warn("存檔 schema 不符，丟棄舊存檔");
      // v4 主存檔與撤回快照一併清除，避免壞存檔殘留或撤回復活舊局。
      localStorage.removeItem(KEY);
      clearUndo();
      clearLegacyKeys();
      return null;
    }
    return data;
  } catch {
    // 解析失敗的壞存檔同樣清除，不留半損狀態。
    try {
      localStorage.removeItem(KEY);
      clearUndo();
      clearLegacyKeys();
    } catch {
      // localStorage 不可用時靜默略過（load 的呼叫端以 null 視為無存檔）。
    }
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
      if (a.optionId !== undefined && typeof a.optionId !== "string") return false;
    }
    // v3（含選項／風險／危機）形狀一律不相容：出現舊統計欄位即丟棄整份存檔。
    if (p.stats.choices !== undefined || p.stats.crises !== undefined) return false;
    if (!p.stats.wagers) return false;
    for (const key of ["double", "correct", "wrong"]) {
      if (!Number.isInteger(p.stats.wagers[key]) || p.stats.wagers[key] < 0) return false;
    }
  }
  if (typeof d.phase !== "string" || !PHASES.has(d.phase)) return false;
  // 銀行制：bank 必存；有 config 時驗證「玩家總和 + 銀行 = 總量」的不變式。
  if (!Number.isInteger(d.bank) || d.bank < 0) return false;
  // v3 的 sharedRisk 不再相容：欄位出現即視為舊存檔丟棄。
  if ("sharedRisk" in d) return false;
  if (typeof config?.gpuTotal === "number") {
    const held = d.players.reduce((sum: number, p: any) => sum + p.gpu, 0);
    if (held + d.bank !== config.gpuTotal) return false;
  }
  if (d.pending !== null && d.pending !== undefined) {
    if (typeof d.pending !== "object") return false;
    if (!["quiz", "card"].includes(d.pending.kind)) return false;
    if (d.pending.kind === "quiz") {
      const q = d.pending.question;
      if (!q || typeof q !== "object") return false;
      if (typeof q.id !== "string" || typeof q.text !== "string" || q.kind !== "choice") return false;
      if (typeof q.hint !== "string" || q.hint.trim().length === 0) return false;
      if (typeof q.videoId !== "string" || q.videoId.trim().length === 0) return false;
      if (!Array.isArray(q.options) || q.options.length !== 4) return false;
      if (typeof q.correctOptionId !== "string") return false;
      if (q.options.filter((option: any) => option && option.id === q.correctOptionId).length !== 1) return false;
      if (d.pending.hintUsed !== undefined && typeof d.pending.hintUsed !== "boolean") return false;
    }
    if (d.pending.kind === "card") {
      // 固定效果卡契約：只有 effect.gpu，不得帶舊版 options／outcomes／risk。
      const card = d.pending.card;
      if (!card || typeof card !== "object" || Array.isArray(card)) return false;
      if ("options" in card || "outcomes" in card || "reveal" in card) return false;
      if (typeof card.id !== "string" || card.id.trim().length === 0) return false;
      if (!["chance", "fate"].includes(card.deck)) return false;
      if (card.deck !== d.pending.deck) return false;
      if (card.status !== "active") return false;
      if (typeof card.topic !== "string" || card.topic.trim().length === 0) return false;
      if (typeof card.title !== "string" || card.title.trim().length === 0) return false;
      if (typeof card.explanation !== "string" || card.explanation.trim().length === 0) return false;
      if (typeof card.imageId !== "string" || card.imageId.trim().length === 0) return false;
      const effect = card.effect;
      if (!effect || typeof effect !== "object" || Array.isArray(effect)) return false;
      const effectKeys = Object.keys(effect);
      if (effectKeys.length !== 1 || effectKeys[0] !== "gpu") return false;
      if (!Number.isInteger(effect.gpu)) return false;
      if (typeof config?.cardGpuMin === "number" && typeof config?.cardGpuMax === "number") {
        if (effect.gpu < config.cardGpuMin || effect.gpu > config.cardGpuMax) return false;
      }
    }
  }
  // 每個 phase 對應的 pending 必須成對出現；否則載入後會沒有面板可操作或卡住流程。
  const requiredPending: Record<string, string | null> = {
    QUIZ: "quiz", CARD: "card",
  };
  const pendingKind = d.pending?.kind ?? null;
  if (pendingKind !== (requiredPending[d.phase] ?? null)) return false;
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
    !("crisis" in d.deckState) &&
    typeof d.boardSize === "number"
  );
}

export function clear() {
  // 同時清掉 v1～v3 舊 key，避免舊存檔殘留誤導（讀取只認 v4，舊版不遷移）。
  localStorage.removeItem(KEY);
  for (const key of LEGACY_SAVE_KEYS) localStorage.removeItem(key);
  for (const key of LEGACY_UNDO_KEYS) localStorage.removeItem(key);
  clearUndo();
}
