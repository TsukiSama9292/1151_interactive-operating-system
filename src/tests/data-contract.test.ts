// 資料契約：20 格棋盤、100 題（50 填空＋50 選擇）、44 張抉擇卡（20 機會／20 命運／4 備用）、卡圖引用。
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { arucoMarkers, board, cards, config, crises, questions, vision } from "../lib/data";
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
  ]) {
    expect(c, `config 不應再有 ${old}`).not.toHaveProperty(old);
  }
});

test("questions 100 題：50 填空＋50 選擇，level/topic 矩陣、來源與基本完整性", () => {
  const qs = (questions as unknown as { questions: Record<string, unknown>[] }).questions;
  expect(qs).toHaveLength(100);
  expect(new Set(qs.map((q) => q.id)).size).toBe(100);
  expect(new Set(qs.map((q) => q.text)).size).toBe(100);

  const fills = qs.filter((q) => q.kind === "fill");
  const choices = qs.filter((q) => q.kind === "choice");
  expect(fills).toHaveLength(50);
  expect(choices).toHaveLength(50);
  expect(qs.filter((q) => q.level === 1), "level 1 總題數").toHaveLength(37);
  expect(qs.filter((q) => q.level === 2), "level 2 總題數").toHaveLength(43);
  expect(qs.filter((q) => q.level === 3), "level 3 總題數").toHaveLength(20);
  expect(choices.filter((q) => q.level === 1), "level 1 選擇題數").toHaveLength(21);
  expect(choices.filter((q) => q.level === 2), "level 2 選擇題數").toHaveLength(19);
  expect(choices.filter((q) => q.level === 3), "level 3 選擇題數").toHaveLength(10);

  // 填空題 topic／level 矩陣（基礎／進階／挑戰）。
  const matrix: Record<string, [number, number, number]> = {
    "ai-basics": [3, 4, 2],
    genai: [3, 5, 0],
    privacy: [3, 4, 1],
    copyright: [2, 4, 2],
    bias: [2, 4, 3],
    sustainability: [3, 3, 2],
  };
  for (const [topic, [l1, l2, l3]] of Object.entries(matrix)) {
    const count = (level: number) =>
      fills.filter((q) => q.topic === topic && q.level === level).length;
    expect(count(1), `${topic} 基礎填空題數`).toBe(l1);
    expect(count(2), `${topic} 進階填空題數`).toBe(l2);
    expect(count(3), `${topic} 挑戰填空題數`).toBe(l3);
  }

  // 選擇題：六主題題數與每題 4 個白話選項、唯一正解。
  for (const [topic, expected] of Object.entries({
    "ai-basics": 10, genai: 9, privacy: 8, copyright: 8, bias: 7, sustainability: 8,
  })) {
    expect(choices.filter((q) => q.topic === topic).length, `${topic} 選擇題數`).toBe(expected);
  }
  for (const q of choices) {
    const options = q.options as { id: string; label: string }[] | undefined;
    expect(Array.isArray(options), `${q.id} options`).toBe(true);
    expect(options!.length, `${q.id} 選項數`).toBe(4);
    expect(options!.map((o) => o.id), `${q.id} 選項 id`).toEqual(["A", "B", "C", "D"]);
    for (const option of options!) {
      expect(String(option.id).trim().length, `${q.id} 選項 id`).toBeGreaterThan(0);
      expect(String(option.label).trim().length, `${q.id} 選項文字`).toBeGreaterThan(0);
    }
    const correctId = q.correctOptionId;
    expect(typeof correctId, `${q.id} correctOptionId`).toBe("string");
    expect(options!.filter((o) => o.id === correctId).length, `${q.id} 正解必須唯一`).toBe(1);
    // 選擇題不需要填空答案欄位。
    expect(q, `${q.id} 選擇題不應有 answers`).not.toHaveProperty("answers");
  }
  // 正解位置平均分布在 A／B／C／D，避免玩家學到「永遠選某一個位置」。
  for (const [id, expected] of Object.entries({ A: 13, B: 13, C: 12, D: 12 })) {
    expect(choices.filter((q) => q.correctOptionId === id).length, `正解 ${id} 題數`).toBe(expected);
  }

  for (const q of qs) {
    expect(q.kind === "fill" || q.kind === "choice", `${q.id} kind`).toBe(true);
    expect(q.level, `${q.id} level`).toBeGreaterThanOrEqual(1);
    expect(q.level, `${q.id} level`).toBeLessThanOrEqual(3);
    expect(String(q.explanation).trim().length, `${q.id} explanation 非空`).toBeGreaterThan(0);
    expect(String(q.text).trim().length, `${q.id} text 非空`).toBeGreaterThan(0);
    expect(String(q.sdg ?? "").trim().length, `${q.id} sdg 非空`).toBeGreaterThan(0);
    const source = q.source as { name?: unknown; url?: unknown } | undefined;
    expect(String(source?.name ?? "").trim().length, `${q.id} source.name 非空`).toBeGreaterThan(0);
    expect(String(source?.url ?? ""), `${q.id} source.url`).toMatch(/^https?:\/\//);
  }
  for (const q of fills) {
    expect(Array.isArray(q.answers) && (q.answers as unknown[]).length > 0, `${q.id} answers 非空`).toBe(true);
    // 填空題不帶選擇題欄位，避免同一題混用兩種作答契約。
    expect(q, `${q.id} 填空題不應有 options`).not.toHaveProperty("options");
    expect(q, `${q.id} 填空題不應有 correctOptionId`).not.toHaveProperty("correctOptionId");
  }
});

test("cards 為抉擇卡：兩選項、效果只允許 GPU 與風險、來源可查", () => {
  // 工單 03 完成完整 44 卡：20 機會 active、20 命運 active、4 備用。
  const cs = (cards as unknown as { cards: Record<string, unknown>[] }).cards;
  expect(cs).toHaveLength(44);
  expect(new Set(cs.map((c) => c.id)).size).toBe(cs.length);
  expect(cs.filter((c) => c.deck === "chance")).toHaveLength(20);
  expect(cs.filter((c) => c.deck === "fate")).toHaveLength(24);
  expect(cs.filter((c) => c.status === "active")).toHaveLength(40);
  expect(cs.filter((c) => c.status === "reserve")).toHaveLength(4);

  const levels = new Set(["verified", "meme", "unsettled", "ai-generated"]);
  for (const c of cs) {
    expect(c, `${c.id} 不應再有職業插圖欄位 art`).not.toHaveProperty("art");
    expect(c, `${c.id} 不應再有自動效果 effect`).not.toHaveProperty("effect");
    expect(["chance", "fate"], `${c.id} deck`).toContain(c.deck);
    expect(["active", "reserve"], `${c.id} status`).toContain(c.status);
    expect(String(c.title).trim().length, `${c.id} title`).toBeGreaterThan(0);
    expect(String(c.meme).trim().length, `${c.id} meme`).toBeGreaterThan(0);
    expect(String(c.scenario).trim().length, `${c.id} scenario`).toBeGreaterThan(0);
    expect(c.year === "evergreen" || Number.isInteger(c.year), `${c.id} year`).toBe(true);
    expect(String(c.topic ?? "").trim().length, `${c.id} topic`).toBeGreaterThan(0);
    expect(c, `${c.id} 缺 imageId`).toHaveProperty("imageId");
    expect(c.imageId === null || typeof c.imageId === "string", `${c.id} imageId 型別`).toBe(true);
    expect(Array.isArray(c.factLevels) && (c.factLevels as unknown[]).length > 0, `${c.id} factLevels`).toBe(true);
    for (const level of c.factLevels as string[]) {
      expect(levels.has(level), `${c.id} 未知事實標籤 ${level}`).toBe(true);
    }

    const options = c.options as Record<string, unknown>[];
    expect(options, `${c.id} 必須剛好兩個選項`).toHaveLength(2);
    expect(options.map((o) => o.id)).toEqual(["A", "B"]);
    for (const o of options) {
      expect(String(o.label).trim().length, `${c.id}${o.id} label`).toBeGreaterThan(0);
      expect(String(o.outcome).trim().length, `${c.id}${o.id} outcome`).toBeGreaterThan(0);
      const effect = o.effect as Record<string, number>;
      for (const [k, v] of Object.entries(effect)) {
        expect(["gpu", "risk"], `${c.id}${o.id} 不允許效果鍵 ${k}`).toContain(k);
        expect(Number.isInteger(v), `${c.id}${o.id} ${k} 必須是整數`).toBe(true);
      }
      expect(effect.gpu ?? 0, `${c.id}${o.id} GPU 下限`).toBeGreaterThanOrEqual(config.cardGpuMin);
      expect(effect.gpu ?? 0, `${c.id}${o.id} GPU 上限`).toBeLessThanOrEqual(config.cardGpuMax);
      expect(effect.risk ?? 0, `${c.id}${o.id} 風險下限`).toBeGreaterThanOrEqual(config.cardRiskMin);
      expect(effect.risk ?? 0, `${c.id}${o.id} 風險上限`).toBeLessThanOrEqual(config.cardRiskMax);
    }

    const reveal = c.reveal as Record<string, unknown>;
    for (const field of ["facts", "context", "lesson", "discussion"]) {
      expect(String(reveal[field] ?? "").trim().length, `${c.id} reveal.${field}`).toBeGreaterThan(0);
    }
    const sources = reveal.sources as Record<string, unknown>[];
    expect(sources.length, `${c.id} 至少一個來源`).toBeGreaterThan(0);
    for (const source of sources) {
      expect(String(source.name ?? "").trim().length, `${c.id} source.name`).toBeGreaterThan(0);
      expect(String(source.url ?? ""), `${c.id} source.url`).toMatch(/^https?:\/\//);
      expect(String(source.date ?? "").trim().length, `${c.id} source.date`).toBeGreaterThan(0);
    }
  }
});

test("完整 44 卡契約：機會／命運／備用都有卡圖、兩選項與效果值域", () => {
  const cs = (cards as unknown as { cards: Record<string, unknown>[] }).cards;
  const assets = (cardAssetsJson as unknown as { assets: Record<string, unknown>[] }).assets;
  const chance = cs.filter((c) => c.deck === "chance");
  const fate = cs.filter((c) => c.deck === "fate" && c.status === "active");
  const reserve = cs.filter((c) => c.status === "reserve");
  expect(chance).toHaveLength(20);
  expect(chance.every((c) => c.status === "active")).toBe(true);
  expect(fate).toHaveLength(20);
  expect(reserve).toHaveLength(4);
  // 備用卡目前全屬命運牌組；換卡時在同一副牌內對調 active／reserve。
  expect(reserve.every((c) => c.deck === "fate")).toBe(true);
  expect(new Set(cs.map((c) => c.id)).size).toBe(44);

  for (const c of cs) {
    // 44 張卡都要有卡圖；缺圖 fallback 只在授權異動或載入失敗時使用。
    expect(typeof c.imageId, `${c.id} 必須有卡圖`).toBe("string");
    const asset = assets.find((a) => a.id === c.imageId);
    expect(asset, `${c.id} 的 imageId ${c.imageId} 未登記在 card-assets.json`).toBeTruthy();
    expect(asset?.cardId, `${c.id} 的卡圖 cardId 不符`).toBe(c.id);
    // 卡圖的來源必須是卡片來源之一，避免 cards.json 與 manifest 各自維護到漂移。
    const sourceUrls = new Set(
      (c.reveal as { sources: { url: string }[] }).sources.map((s) => s.url),
    );
    expect(sourceUrls.has(String(asset?.sourceUrl)), `${c.id} 卡圖來源不在卡片來源清單`).toBe(true);

    const options = c.options as { id: string; effect: { gpu?: number; risk?: number } }[];
    expect(options, `${c.id} 必須剛好兩個選項`).toHaveLength(2);
    for (const o of options) {
      const gpu = o.effect.gpu ?? 0;
      const risk = o.effect.risk ?? 0;
      expect(gpu, `${c.id}${o.id} GPU 下限`).toBeGreaterThanOrEqual(config.cardGpuMin);
      expect(gpu, `${c.id}${o.id} GPU 上限`).toBeLessThanOrEqual(config.cardGpuMax);
      expect(risk, `${c.id}${o.id} 風險下限`).toBeGreaterThanOrEqual(config.cardRiskMin);
      expect(risk, `${c.id}${o.id} 風險上限`).toBeLessThanOrEqual(config.cardRiskMax);
    }
  }
});

test("命運與備用卡效果逐張符合 spec 表", () => {
  const cs = (cards as unknown as { cards: Record<string, unknown>[] }).cards;
  const expected: Record<string, [number, number, number, number]> = {
    "card-23-02": [2, 1, 0, -1],
    "card-23-03": [2, 1, 0, 0],
    "card-23-05": [2, 2, -1, 0],
    "card-23-07": [1, 1, -1, 0],
    "card-23-11": [1, 1, -1, 0],
    "card-24-01": [2, 2, 0, -1],
    "card-24-04": [1, 1, -1, 0],
    "card-24-05": [2, 2, -1, 0],
    "card-24-08": [2, 1, -1, 0],
    "card-24-10": [2, 1, -1, 0],
    "card-24-11": [1, 1, 0, -1],
    "card-25-04": [1, 1, 0, -1],
    "card-25-06": [2, 1, 0, -1],
    "card-25-08": [1, 1, 0, -1],
    "card-25-09": [2, 1, -1, 0],
    "card-26-02": [2, 2, 0, -1],
    "card-26-03": [2, 1, 0, -1],
    "card-26-08": [1, 2, -1, 0],
    "card-26-09": [2, 1, 0, -1],
    "card-ever-01": [1, 1, 0, -1],
    "card-23-08": [1, 1, -1, 0],
    "card-25-02": [1, 1, -1, 0],
    "card-26-05": [1, 1, -1, 0],
    "card-26-07": [1, 1, 0, 0],
  };
  expect(Object.keys(expected), "效果表必須覆蓋 24 張命運與備用卡").toHaveLength(24);
  for (const [id, [ag, ar, bg, br]] of Object.entries(expected)) {
    const card = cs.find((c) => c.id === id);
    expect(card, `${id} 不在卡池`).toBeTruthy();
    const options = card?.options as { id: string; effect: { gpu?: number; risk?: number } }[];
    expect(options, `${id} 選項`).toHaveLength(2);
    expect(options[0].effect, `${id} A 效果`).toEqual({ gpu: ag, risk: ar });
    expect(options[1].effect, `${id} B 效果`).toEqual({ gpu: bg, risk: br });
  }
});

test("config GPU 銀行：全場總量 30、每人初始 3、初始配置不超過總量", () => {
  expect(config.gpuTotal).toBe(30);
  expect(config.initialGPU).toBe(3);
  expect(config.initialGPU * config.playersMax).toBeLessThanOrEqual(config.gpuTotal);
  expect(config.undoDepth).toBe(12);
});

test("合作危機 6 個：三個選項、一個正確、圖片與關聯卡都存在", () => {
  const list = (crises as unknown as { crises: Record<string, unknown>[] }).crises;
  expect(list).toHaveLength(6);
  expect(new Set(list.map((c) => c.id)).size).toBe(6);

  const cardIds = new Set((cards as unknown as { cards: { id: string }[] }).cards.map((c) => c.id));
  const assets = (cardAssetsJson as unknown as { assets: { id: string }[] }).assets;
  const assetIds = new Set(assets.map((a) => a.id));

  for (const c of list) {
    expect(String(c.title ?? "").trim().length, `${c.id} title`).toBeGreaterThan(0);
    expect(String(c.scenario ?? "").trim().length, `${c.id} scenario`).toBeGreaterThan(0);
    expect(String(c.lesson ?? "").trim().length, `${c.id} lesson`).toBeGreaterThan(0);
    expect(c.imageId === null || typeof c.imageId === "string", `${c.id} imageId 型別`).toBe(true);
    if (typeof c.imageId === "string") {
      expect(assetIds.has(c.imageId), `${c.id} 的 imageId ${c.imageId} 未登記`).toBe(true);
    }
    const related = c.relatedCardIds as string[];
    expect(Array.isArray(related), `${c.id} relatedCardIds`).toBe(true);
    for (const id of related) {
      expect(cardIds.has(id), `${c.id} 關聯卡 ${id} 不在卡池`).toBe(true);
    }

    const options = c.options as { id: string; label: string; correct?: boolean; outcome: string }[];
    expect(options, `${c.id} 必須剛好三個選項`).toHaveLength(3);
    expect(options.map((o) => o.id), `${c.id} 選項 id`).toEqual(["A", "B", "C"]);
    expect(options.filter((o) => o.correct === true), `${c.id} 必須剛好一個正確選項`).toHaveLength(1);
    for (const o of options) {
      expect(String(o.label ?? "").trim().length, `${c.id}${o.id} label`).toBeGreaterThan(0);
      expect(String(o.outcome ?? "").trim().length, `${c.id}${o.id} outcome`).toBeGreaterThan(0);
      expect(typeof o.correct, `${c.id}${o.id} correct 必須是布林`).toBe("boolean");
    }
  }
  // 正確答案不能全落在同一個位置，否則玩家會學到「永遠選 B」。
  const correctIds = list.map((c) => {
    const options = c.options as { id: string; correct: boolean }[];
    return options.find((o) => o.correct)!.id;
  });
  expect(new Set(correctIds)).toEqual(new Set(["A", "B", "C"]));
});

test("危機數值集中在 config：成功 +1、失敗 −1、失敗風險為上限一半", () => {
  expect(config.sharedRiskMax).toBe(6);
  expect(config.crisisSuccessGpu).toBe(1);
  expect(config.crisisFailureGpu).toBe(-1);
  expect(config.crisisFailureRisk).toBe(Math.floor(config.sharedRiskMax / 2));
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
