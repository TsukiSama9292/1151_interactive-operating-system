// 讀取 data/*.json 的唯一入口（fetch，需經靜態伺服器開啟）。
const cache = {};

async function load(name) {
  if (!cache[name]) {
    const res = await fetch(`data/${name}.json`);
    if (!res.ok) throw new Error(`failed to load data/${name}.json: ${res.status}`);
    cache[name] = await res.json();
  }
  return cache[name];
}

export async function loadAll() {
  const [config, board, questions, cards, vision] = await Promise.all([
    load("config"),
    load("board"),
    load("questions"),
    load("cards"),
    load("vision"),
  ]);
  return { config, board, questions, cards, vision };
}
