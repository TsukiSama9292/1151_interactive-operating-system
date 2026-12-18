// 資料契約：20 格棋盤、100 題選擇題、21 張固定效果迷因卡（10 機會／11 命運）、卡圖引用。
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { arucoMarkers, board, cards, config, questions, videos, vision } from "../lib/data";
import cardAssetsJson from "../data/card-assets.json";

test("board 為 6x6 外圈 20 格，index 順序與 spec 第 2 節一致", () => {
  const b = board as unknown as { size: number; tiles: Record<string, unknown>[] };
  expect(b.size).toBe(6);
  // vision.size 與 board.size 必須一致（UI 走 board.size、AR 走 vision.size，雙來源需交叉驗證）
  expect((vision as unknown as { size?: number }).size).toBe(b.size);
  expect(b.tiles).toHaveLength(20);
  expect(b.tiles.map((t) => t.index)).toEqual(Array.from({ length: 20 }, (_, i) => i));

  const byType = (type: string) => b.tiles.filter((t) => t.type === type).map((t) => t.index);
  expect(b.tiles[0]).toMatchObject({ type: "start", name: expect.stringContaining("GO") });
  expect(byType("chance")).toEqual([5]);
  expect(byType("jail")).toEqual([10]);
  expect(byType("fate")).toEqual([15]);

  const quiz = b.tiles.filter((t) => t.type === "quiz");
  expect(quiz).toHaveLength(10);
  const byLevel = (level: number) => quiz.filter((t) => t.level === level).map((t) => t.index);
  expect(byLevel(1)).toEqual([1, 6, 13]);
  expect(byLevel(2)).toEqual([3, 8, 12, 18]);
  expect(byLevel(3)).toEqual([9, 16, 19]);

  const events = b.tiles.filter((t) => t.type === "event").map((t) => t.index);
  expect(events).toEqual([2, 4, 7, 11, 14, 17]);
  for (const t of b.tiles.filter((x) => x.type === "event")) {
    expect(t.effect, `事件格 ${t.index} 缺 effect`).toBeTruthy();
    expect(t.knowledge, `事件格 ${t.index} 缺 knowledge`).toBeTruthy();
  }
  for (const type of ["station", "charging"]) {
    expect(byType(type), `board 不應再有 ${type} 型別`).toEqual([]);
  }
});

test("config 為小額 GPU 經濟，舊欄位全部移除", () => {
  const c = config as unknown as Record<string, unknown>;
  expect(c.initialGPU).toBe(3);
  expect(c.questionReward).toEqual({ "1": 1, "2": 2, "3": 3 });
  expect(c.wrongPenalty).toBe(1);
  expect(c.diceSides).toBe(6);
  expect(c.playersMin).toBe(2);
  expect(c.playersMax).toBe(4);
  for (const old of [
    "passStartGPU",
    "stationPriceMin",
    "stationPriceMax",
    "tollMin",
    "tollMax",
    "tollMultiplierCorrect",
    "tollMultiplierWrong",
    "sellRatio",
    "chargeRestTurns",
    "chargeBonusGPU",
    "hintRewardRatio",
    "maxTileTriggerDepth",
    "sharedRiskMax",
    "crisisSuccessGpu",
    "crisisFailureGpu",
    "crisisFailureRisk",
    "cardRiskMin",
    "cardRiskMax",
  ]) {
    expect(c, `config 不應再有 ${old}`).not.toHaveProperty(old);
  }
});

test("questions 100 題全為選擇題，level/topic 矩陣、來源與基本完整性", () => {
  const qs = (questions as unknown as { questions: Record<string, unknown>[] }).questions;
  expect(qs).toHaveLength(100);
  expect(new Set(qs.map((q) => q.id)).size).toBe(100);
  expect(new Set(qs.map((q) => q.text)).size).toBe(100);
  expect(qs.every((q) => q.kind === "choice"), "全部題目應為 choice").toBe(true);
  expect(qs.filter((q) => q.kind !== "choice"), "不應再保留填空題").toHaveLength(0);
  expect(qs.filter((q) => q.level === 1), "level 1 總題數").toHaveLength(36);
  expect(qs.filter((q) => q.level === 2), "level 2 總題數").toHaveLength(40);
  expect(qs.filter((q) => q.level === 3), "level 3 總題數").toHaveLength(24);

  // 六主題 × 三難度矩陣（基礎／進階／挑戰）——依 100.json 題目內容分類。
  const matrix: Record<string, [number, number, number]> = {
    "ai-basics": [9, 7, 3],
    genai: [5, 7, 4],
    privacy: [6, 6, 4],
    copyright: [5, 7, 5],
    bias: [5, 6, 4],
    sustainability: [6, 7, 4],
  };
  const videoIds = new Set(
    (videos as unknown as { videos: { id: string }[] }).videos.map((video) => video.id),
  );
  for (const [topic, [l1, l2, l3]] of Object.entries(matrix)) {
    const count = (level: number) =>
      qs.filter((q) => q.topic === topic && q.level === level).length;
    expect(count(1), `${topic} 基礎題數`).toBe(l1);
    expect(count(2), `${topic} 進階題數`).toBe(l2);
    expect(count(3), `${topic} 挑戰題數`).toBe(l3);
  }

  for (const q of qs) {
    expect(q.kind, `${q.id} kind`).toBe("choice");
    expect(q.level, `${q.id} level`).toBeGreaterThanOrEqual(1);
    expect(q.level, `${q.id} level`).toBeLessThanOrEqual(3);
    expect(String(q.explanation).trim().length, `${q.id} explanation 非空`).toBeGreaterThan(0);
    expect(String(q.hint).trim().length, `${q.id} hint 非空`).toBeGreaterThan(0);
    expect(videoIds.has(String(q.videoId)), `${q.id} videoId ${q.videoId} 未登記在 videos.json`).toBe(true);
    expect(String(q.text).trim().length, `${q.id} text 非空`).toBeGreaterThan(0);
    expect(String(q.text), `${q.id} 不應再保留填空底線`).not.toContain("____");
    expect(String(q.sdg ?? "").trim().length, `${q.id} sdg 非空`).toBeGreaterThan(0);
    const source = q.source as { name?: unknown; url?: unknown } | undefined;
    expect(String(source?.name ?? "").trim().length, `${q.id} source.name 非空`).toBeGreaterThan(0);
    expect(String(source?.url ?? ""), `${q.id} source.url`).toMatch(/^https?:\/\//);

    const options = q.options as { id: string; label: string }[] | undefined;
    expect(Array.isArray(options), `${q.id} options`).toBe(true);
    expect(options!.length, `${q.id} 選項數`).toBe(4);
    expect(options!.map((o) => o.id), `${q.id} 選項 id`).toEqual(["A", "B", "C", "D"]);
    for (const option of options!) {
      expect(String(option.id).trim().length, `${q.id} 選項 id`).toBeGreaterThan(0);
      expect(String(option.label).trim().length, `${q.id} 選項文字`).toBeGreaterThan(0);
    }
    expect(new Set(options!.map((o) => o.label)).size, `${q.id} 選項文字不可重複`).toBe(4);
    const correctId = q.correctOptionId;
    expect(typeof correctId, `${q.id} correctOptionId`).toBe("string");
    expect(options!.filter((o) => o.id === correctId).length, `${q.id} 正解必須唯一`).toBe(1);
    expect(q, `${q.id} 選擇題不應有填空 answers 欄位`).not.toHaveProperty("answers");
  }
  // 正解位置平均分布在 A／B／C／D，避免玩家學到「永遠選某一個位置」。
  for (const [id, expected] of Object.entries({ A: 25, B: 25, C: 25, D: 25 })) {
    expect(qs.filter((q) => q.correctOptionId === id).length, `正解 ${id} 題數`).toBe(expected);
  }
});

test("videos 13 支教學影片：穩定 id、YouTube 嵌入片段與主題完整", () => {
  const list = (videos as unknown as { videos: Record<string, unknown>[] }).videos;
  expect(list).toHaveLength(13);
  expect(new Set(list.map((v) => v.id)).size).toBe(13);
  const validTopics = new Set(["ai-basics", "genai", "privacy", "copyright", "bias", "sustainability"]);
  for (const v of list) {
    expect(validTopics.has(String(v.topic)), `${v.id} topic`).toBe(true);
    expect(String(v.title ?? "").trim().length, `${v.id} title`).toBeGreaterThan(0);
    expect(String(v.description ?? "").trim().length, `${v.id} description`).toBeGreaterThan(0);
    expect(String(v.youtubeId ?? ""), `${v.id} youtubeId`).toMatch(/^[A-Za-z0-9_-]{11}$/);
    expect(Number.isInteger(v.startSeconds), `${v.id} startSeconds`).toBe(true);
    expect(Number.isInteger(v.endSeconds), `${v.id} endSeconds`).toBe(true);
    expect(v.startSeconds as number, `${v.id} 起訖秒數`).toBeGreaterThanOrEqual(0);
    expect(v.endSeconds as number, `${v.id} 起訖秒數`).toBeGreaterThan(v.startSeconds as number);
    expect(String(v.timeRange ?? "").trim().length, `${v.id} timeRange`).toBeGreaterThan(0);
    expect(String(v.url ?? ""), `${v.id} url`).toMatch(/^https:\/\/www\.youtube\.com\/watch\?v=/);
    expect(String(v.url), `${v.id} url 對應 youtubeId`).toContain(String(v.youtubeId));
  }
  // 題目若直接引用 YouTube，影片對應必須與來源一致；未引用者也要有主題對應影片。
  const qs = (questions as unknown as {
    questions: { id: string; videoId: string; source?: { url?: string } }[];
  }).questions;
  const byId = new Map(list.map((v) => [String(v.id), v]));
  for (const q of qs) {
    const video = byId.get(q.videoId);
    expect(video, `${q.id} videoId`).toBeTruthy();
    const cited = String(q.source?.url ?? "");
    if (cited.includes("youtube.com/watch")) {
      expect(cited, `${q.id} 的影片來源應與 videoId 對應`).toContain(String(video?.youtubeId));
    }
  }
});

test("cards 為 21 張固定效果迷因卡：10 機會＋11 命運，效果值域與欄位契約", () => {
  const cs = (cards as unknown as { cards: Record<string, unknown>[] }).cards;
  expect(cs).toHaveLength(21);
  expect(cs.map((c) => c.id)).toEqual(
    Array.from({ length: 21 }, (_, i) => `card-meme-${String(i + 1).padStart(2, "0")}`),
  );
  expect(cs.filter((c) => c.deck === "chance"), "機會卡數量").toHaveLength(10);
  expect(cs.filter((c) => c.deck === "fate"), "命運卡數量").toHaveLength(11);
  expect(cs.every((c) => c.status === "active"), "全部卡應為 active（無備用卡）").toBe(true);

  const forbidden = ["options", "outcomes", "reveal", "factLevels", "meme", "scenario", "year"];
  for (const c of cs) {
    for (const key of forbidden) {
      expect(c, `${String(c.id)} 不應再有欄位 ${key}`).not.toHaveProperty(key);
    }
    expect(String(c.topic ?? "").trim().length, `${String(c.id)} topic`).toBeGreaterThan(0);
    expect(String(c.title ?? "").trim().length, `${String(c.id)} title`).toBeGreaterThan(0);
    expect(String(c.explanation ?? "").trim().length, `${String(c.id)} explanation`).toBeGreaterThan(0);
    expect(c.imageId, `${String(c.id)} imageId 應與卡 id 相同`).toBe(c.id);

    const effect = c.effect as Record<string, unknown>;
    expect(Object.keys(effect), `${String(c.id)} effect 只允許 gpu`).toEqual(["gpu"]);
    expect(Number.isInteger(effect.gpu), `${String(c.id)} effect.gpu 應為整數`).toBe(true);
    expect(effect.gpu as number, `${String(c.id)} effect.gpu 下限`).toBeGreaterThanOrEqual(config.cardGpuMin);
    expect(effect.gpu as number, `${String(c.id)} effect.gpu 上限`).toBeLessThanOrEqual(config.cardGpuMax);
  }

  // 平衡合約（spec §B）：機會合計 +13、命運合計 −12；機會以正向為主。
  const sumOf = (deck: string) =>
    cs.filter((c) => c.deck === deck).reduce((sum, c) => sum + ((c.effect as { gpu: number }).gpu), 0);
  expect(sumOf("chance"), "機會卡效果總和").toBe(13);
  expect(sumOf("fate"), "命運卡效果總和").toBe(-12);
  const chanceValues = cs.filter((c) => c.deck === "chance").map((c) => (c.effect as { gpu: number }).gpu);
  expect(chanceValues.filter((v) => v > 0).length, "機會卡正向張數").toBeGreaterThanOrEqual(8);
});

test("每張迷因卡都登記了卡圖：檔案存在、classroom-use、來源註記，預算內", () => {
  const assets = (cardAssetsJson as unknown as {
    assets: {
      id: string; cardId: string; path: string; kind: string; rights: string;
      credit: string; sourceUrl?: string; sourceNote?: string; bytes: number;
    }[];
  }).assets;
  expect(assets).toHaveLength(21);
  const byId = new Map(assets.map((a) => [a.id, a]));
  let total = 0;
  for (const c of (cards as unknown as { cards: { id: string; imageId: string }[] }).cards) {
    const asset = byId.get(c.imageId);
    expect(asset, `${c.id} 應在卡牌圖片清單`).toBeTruthy();
    expect(asset!.cardId).toBe(c.id);
    expect(asset!.kind).toBe("meme");
    expect(asset!.rights).toBe("classroom-use");
    expect(asset!.credit).toContain("finish.zip");
    expect(asset!.sourceNote ?? asset!.sourceUrl ?? "", `${c.id} 來源註記或 URL`).not.toBe("");
    const file = join(process.cwd(), "public", asset!.path);
    expect(existsSync(file), `${asset!.path} 應存在`).toBe(true);
    const bytes = readFileSync(file).length;
    expect(bytes, `${asset!.id} 單張位元組`).toBe(asset!.bytes);
    expect(bytes, `${asset!.id} 單張上限`).toBeLessThanOrEqual(300 * 1024);
    total += bytes;
  }
  expect(total, "卡圖總量上限").toBeLessThanOrEqual(12 * 1024 * 1024);
});

test("config GPU 銀行：全場總量 30、每人初始 3、初始配置不超過總量", () => {
  expect(config.gpuTotal).toBe(30);
  expect(config.initialGPU).toBe(3);
  expect(config.initialGPU * config.playersMax).toBeLessThanOrEqual(config.gpuTotal);
  expect(config.undoDepth).toBe(12);
});

test("風險／危機機制已退場：config 無相關欄位、crises 資料檔不存在", () => {
  const c = config as unknown as Record<string, unknown>;
  for (const old of [
    "sharedRiskMax", "crisisSuccessGpu", "crisisFailureGpu", "crisisFailureRisk",
    "cardRiskMin", "cardRiskMax",
  ]) {
    expect(c, `config 不應再有 ${old}`).not.toHaveProperty(old);
  }
  expect(existsSync(join(process.cwd(), "src/data/crises.json")), "crises.json 應已刪除").toBe(false);
});

test("資料檔與列印素材不含職業命名（玩家一律以編號稱呼）", () => {
  const forbidden = ["工程師", "設計師", "記者", "學生"];
  const root = process.cwd();
  const files = [
    ...readdirSync(join(root, "src/data"))
      .filter((name) => name.endsWith(".json"))
      // 題目情境會自然提到「學生」等角色，不是玩家代表物命名；其餘資料檔才檢查。
      .filter((name) => name !== "questions.json")
      .map((name) => join(root, "src/data", name)),
    ...["piece-10", "piece-11", "piece-12", "piece-13"]
      .map((name) => join(root, "src/assets", `${name}.svg`))
      .filter((file) => existsSync(file)),
    join(root, "src/app/print/page.tsx"),
    join(root, "src/components/PieceNet.tsx"),
    join(root, "src/components/GpuSheet.tsx"),
    join(root, "src/components/PrintButton.tsx"),
    join(root, "src/lib/printables.ts"),
  ];
  for (const file of files) {
    const raw = readFileSync(file, "utf-8");
    for (const word of forbidden) {
      expect(raw.includes(word), `${file} 不應出現「${word}」`).toBe(false);
    }
  }
});

test("vision 的 refine 與 prefilter 參數集中在 vision.json", () => {
  expect(vision.refine).toEqual({
    minRepDistance: 10,
    errorCorrectionRate: 3,
    checkAllOrders: true,
  });
  expect(vision.prefilter).toEqual({
    scale: 1.3,
    bilateralD: 8,
    bilateralSigmaColor: 60,
    bilateralSigmaSpace: 60,
    adaptiveThreshWinSizeMin: 3,
    adaptiveThreshWinSizeMax: 23,
    adaptiveThreshWinSizeStep: 4,
    cooldownFrames: 4,
  });
});

test("ArUco 玩家 ID 與視覺定位同源，且不與角標重疊", () => {
  const markers = arucoMarkers as unknown as {
    corners: number[];
    players: number[];
    patterns: Record<string, number[][]>;
  };
  expect(markers.players).toEqual(vision.playerIds);
  expect(markers.corners).toEqual(vision.cornerIds);
  for (const id of markers.players) {
    expect(vision.cornerIds.includes(id), `玩家標記 ${id} 與角標重疊`).toBe(false);
    expect(markers.patterns[String(id)], `缺少 ArUco ${id} 圖樣`).toBeDefined();
  }
});
