// localStorage 存檔：唯一 key 版本化；schema 不符直接丟棄，不修半損狀態。
const KEY = "monopoly-ai-save-v1";

export function save(state) {
  try {
    const { _board, ...rest } = state; // 顯示層資料不進存檔
    localStorage.setItem(KEY, JSON.stringify({ ...rest, savedAt: Date.now() }));
  } catch (e) {
    console.warn("save failed", e);
  }
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!isValid(data)) {
      console.warn("save schema mismatch, discarding");
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

function isValid(d) {
  return (
    d &&
    Array.isArray(d.players) &&
    d.players.length >= 2 &&
    typeof d.phase === "string" &&
    typeof d.turnIndex === "number" &&
    Array.isArray(d.usedQuestions)
  );
}

export function clear() {
  localStorage.removeItem(KEY);
}
