// 設計 token → Three.js 顏色整數。唯一色彩來源仍是 tokens.css；讀不到時用中性色。
export const NEUTRAL_COLOR = 0x888888;

export function readCssColor(token: string, fallback = NEUTRAL_COLOR): number {
  if (typeof document === "undefined") return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  if (/^#[0-9a-f]{6}$/i.test(value)) return parseInt(value.slice(1), 16);
  if (/^#[0-9a-f]{3}$/i.test(value)) {
    const [r, g, b] = value.slice(1).split("");
    return parseInt(`${r}${r}${g}${g}${b}${b}`, 16);
  }
  return fallback;
}

// Canvas 2D 需要 CSS 字串；仍以 tokens.css 為唯一色值來源。
export function readCssColorString(token: string, fallback = "#888888"): string {
  return `#${readCssColor(token, parseInt(fallback.slice(1), 16)).toString(16).padStart(6, "0")}`;
}
