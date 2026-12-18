// localStorage 存檔：主存檔與撤回快照各自版本化；schema 不符直接丟棄，不修半損狀態。
// 人數邊界與格位邊界由 config/board 派生（呼叫端傳入），不在此硬編。
import {
  parseQualityPreference, serializeQualityPreference, type QualityPreference,
} from "./board-quality";

const KEY = "monopoly-ai-save-v3";
const UNDO_KEY = "monopoly-ai-undo-v3";
const LEGACY_SAVE_KEYS = ["monopoly-ai-save-v1", "monopoly-ai-save-v2"];
const LEGACY_UNDO_KEYS = ["monopoly-ai-undo-v1", "monopoly-ai-undo-v2"];
const QUALITY_KEY = "monopoly-ai-quality-v1";

const PHASES = new Set(["WAIT_ROLL", "MOVING", "TRIGGER_TILE", "QUIZ", "CARD", "CRISIS", "GAME_OVER"]);

// 舊版存檔與撤回都不遷移；讀不到 v3 時一併移除，避免殘留資料被誤認為可續玩。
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
      clearLegacyKeys();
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
      if (a.optionId !== undefined && typeof a.optionId !== "string") return false;
    }
    if (!Array.isArray(p.stats.choices)) return false;
    for (const c of p.stats.choices) {
      if (!c || typeof c.cardId !== "string" || typeof c.optionId !== "string") return false;
      if (!Number.isFinite(c.gpu) || !Number.isFinite(c.risk)) return false;
    }
    if (!p.stats.crises || !Number.isInteger(p.stats.crises.total) || p.stats.crises.total < 0) return false;
    if (!Number.isInteger(p.stats.crises.success) || p.stats.crises.success < 0 || p.stats.crises.success > p.stats.crises.total) return false;
    if (!p.stats.wagers) return false;
    for (const key of ["double", "correct", "wrong"]) {
      if (!Number.isInteger(p.stats.wagers[key]) || p.stats.wagers[key] < 0) return false;
    }
  }
  if (typeof d.phase !== "string" || !PHASES.has(d.phase)) return false;
  // 銀行制：bank 必存；有 config 時驗證「玩家總和 + 銀行 = 總量」的不變式。
  if (!Number.isInteger(d.bank) || d.bank < 0) return false;
  const maxRisk = config?.sharedRiskMax;
  if (!Number.isInteger(d.sharedRisk) || d.sharedRisk < 0) return false;
  if (typeof maxRisk === "number" && d.sharedRisk > maxRisk) return false;
  if (typeof config?.gpuTotal === "number") {
    const held = d.players.reduce((sum: number, p: any) => sum + p.gpu, 0);
    if (held + d.bank !== config.gpuTotal) return false;
  }
  if (d.pending !== null && d.pending !== undefined) {
    if (typeof d.pending !== "object") return false;
    if (!["quiz", "card", "crisis"].includes(d.pending.kind)) return false;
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
      const card = d.pending.card;
      if (!card || !Array.isArray(card.options) || card.options.length !== 3) return false;
      if (card.options.map((o: any) => o?.id).join(",") !== "A,B,C") return false;
      for (const option of card.options) {
        if (!option || typeof option.label !== "string" || option.label.trim().length === 0) return false;
        if (!Array.isArray(option.outcomes) || option.outcomes.length === 0) return false;
        for (const outcome of option.outcomes) {
          if (!outcome || typeof outcome.outcome !== "string" || outcome.outcome.trim().length === 0) return false;
          if (!Number.isInteger(outcome.weight) || outcome.weight <= 0) return false;
          const effect = outcome.effect;
          if (!effect || typeof effect !== "object" || Array.isArray(effect)) return false;
          for (const [key, value] of Object.entries(effect)) {
            if (!["gpu", "risk"].includes(key)) return false;
            if (!Number.isInteger(value)) return false;
            if (key === "gpu" && typeof config?.cardGpuMin === "number" && typeof config?.cardGpuMax === "number") {
              if ((value as number) < config.cardGpuMin || (value as number) > config.cardGpuMax) return false;
            }
            if (key === "risk" && typeof config?.cardRiskMin === "number" && typeof config?.cardRiskMax === "number") {
              if ((value as number) < config.cardRiskMin || (value as number) > config.cardRiskMax) return false;
            }
          }
        }
      }
    }
    if (d.pending.kind === "crisis") {
      const crisis = d.pending.crisis;
      if (!crisis || typeof crisis.id !== "string" || !Array.isArray(crisis.options) || crisis.options.length !== 3) return false;
      if (typeof crisis.title !== "string" || crisis.title.trim().length === 0) return false;
      if (typeof crisis.scenario !== "string" || crisis.scenario.trim().length === 0) return false;
      if (typeof crisis.lesson !== "string" || crisis.lesson.trim().length === 0) return false;
      if (typeof d.pending.triggerCardId !== "string" || d.pending.triggerCardId.length === 0) return false;
      for (const option of crisis.options) {
        if (!option || typeof option.id !== "string" || typeof option.label !== "string" || typeof option.outcome !== "string") return false;
        if (typeof option.correct !== "boolean") return false;
      }
      if (crisis.options.filter((option: any) => option.correct === true).length !== 1) return false;
    }
  }
  // 每個 phase 對應的 pending 必須成對出現；否則載入後會沒有面板可操作或卡住流程。
  const requiredPending: Record<string, string | null> = {
    QUIZ: "quiz", CARD: "card", CRISIS: "crisis",
  };
  const pendingKind = d.pending?.kind ?? null;
  if (pendingKind !== (requiredPending[d.phase] ?? null)) return false;
  // 危機必須停在風險滿點，否則重載後狀態與 UI 不一致。
  if (d.phase === "CRISIS" && typeof maxRisk === "number" && d.sharedRisk !== maxRisk) return false;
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
    Array.isArray(d.deckState.crisis) &&
    typeof d.boardSize === "number"
  );
}

export function clear() {
  // 同時清掉 v1／v2 舊 key，避免舊存檔殘留誤導（讀取只認 v3，舊版不遷移）。
  localStorage.removeItem(KEY);
  for (const key of LEGACY_SAVE_KEYS) localStorage.removeItem(key);
  for (const key of LEGACY_UNDO_KEYS) localStorage.removeItem(key);
  clearUndo();
}
