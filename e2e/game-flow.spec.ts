// Playwright E2E：20 格版情境，硬斷言（不吞錯）、失敗非零退出
import { expect, test, type Page } from "@playwright/test";
import configData from "../src/data/config.json" with { type: "json" };

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

async function freshGame(page: Page, url = "/") {
  await page.goto(url);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByRole("button", { name: "擲骰" })).toBeEnabled();
}

// 結算目前面板：答題先看結果再按「繼續」、抽卡按知道了；遊戲結束面板直接返回。
async function resolveModal(page: Page) {
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const heading = await dialog.getByRole("heading", { level: 2 }).textContent();
  if (heading === "遊戲結束") return;
  if (await dialog.getByLabel("你的答案").count()) {
    await dialog.getByLabel("你的答案").fill("不需要的答案");
    await dialog.getByRole("button", { name: "送出答案" }).click();
    await dialog.getByRole("button", { name: "繼續" }).click();
  } else {
    await dialog.getByRole("button", { name: "知道了" }).click();
  }
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

async function pickTile(page: Page, index: number) {
  // 3D 主視角的格位按鈕在 sr-only 導覽區；2D 降級在棋盤格內。以小地圖以外的範圍選格。
  const nav = page.getByRole("navigation", { name: "格位鍵盤選單" });
  const scope = (await nav.count()) > 0 ? nav : page.locator(".board");
  const tile = scope.getByRole("button", { name: new RegExp(`格位 ${index}(，|$)`) }).first();
  await tile.focus();
  await page.keyboard.press("Enter");
}

async function playQuizTile(page: Page, index = 1) {
  await page.getByRole("button", { name: "擲骰" }).click();
  await pickTile(page, index);
  await expect(page.getByRole("dialog")).toBeVisible();
}

// 依題幹從題庫找正解（level 1 全集），供 UI 答題時給正確答案。
const LEVEL1_ANSWERS: [RegExp, string][] = [
  [/用大量資料教導模型/, "訓練"],
  [/ChatGPT 這類聊天機器人/, "生成式 AI"],
  [/身分證字號/, "個資"],
  [/文章整段貼到網路/, "著作"],
  [/求職者收到不同結果/, "偏見"],
  [/增加____排放/, "碳"],
  [/依「有沒有貓」/, "分類"],
  [/續寫一篇文章/, "生成"],
  [/不多蒐集/, "最小化"],
  [/從未見過的資料/, "驗證"],
];
function level1Answer(text: string): string {
  const hit = LEVEL1_ANSWERS.find(([re]) => re.test(text));
  if (!hit) throw new Error(`找不到 level1 正解：${text}`);
  return hit[1];
}

// 寫入完整 v2 存檔；mutate 後可指定 rebuildDeck 以重建牌堆（避免空牌堆抽卡時洗牌不確定）。
async function seedState(page: Page, mutate: (state: Record<string, unknown>) => void, expectRollEnabled = true) {
  await page.goto("/");
  await page.evaluate((setup) => {
    const state = JSON.parse(setup);
    localStorage.setItem("monopoly-ai-save-v2", JSON.stringify(state));
  }, JSON.stringify((() => {
    const base: Record<string, unknown> = {
      phase: "WAIT_ROLL",
      players: [
        { id: "p1", name: "玩家 1", gpu: 1, position: 0, skipTurns: 0, stats: { correct: 1, wrong: 0, topics: { "ai-basics": 1 }, wrongIds: [], attempts: [{ questionId: "q-basics-01", given: "訓練", correct: true }] } },
        { id: "p2", name: "玩家 2", gpu: 5, position: 0, skipTurns: 0, stats: { correct: 0, wrong: 0, topics: {}, wrongIds: [], attempts: [] } },
      ],
      turnIndex: 0, turnSeq: 0, dice: 0, rngSeed: 42, rngIndex: 0, usedQuestions: ["q-basics-01"],
      deckState: { chance: [], fate: [] }, pending: null, banner: null, log: [],
      winnerIds: [], rerolledThisTurn: false, boardSize: 20, savedAt: Date.now(),
    };
    mutate(base);
    // 銀行制：存檔必須滿足「玩家持有 + 銀行 = 總量」，種子依 mutate 後的玩家 GPU 重算。
    const held = (base.players as { gpu: number }[]).reduce((sum, p) => sum + p.gpu, 0);
    base.bank = configData.gpuTotal - held;
    return base;
  })()));
  await page.reload();
  if (expectRollEnabled) {
    await expect(page.getByRole("button", { name: "擲骰" })).toBeEnabled();
  }
}

async function readSave(page: Page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem("monopoly-ai-save-v2") ?? "{}"));
}

// 固定第一顆骰為 1（seed 42、rngIndex 14）：從 GO 出發自動走到格 1（題目・基礎）。
async function seedRollOne(page: Page) {
  await seedState(page, (state) => {
    state.players = [
      { id: "p1", name: "玩家 1", gpu: 3, position: 0, skipTurns: 0, stats: { correct: 0, wrong: 0, topics: {}, wrongIds: [], attempts: [] } },
      { id: "p2", name: "玩家 2", gpu: 3, position: 0, skipTurns: 0, stats: { correct: 0, wrong: 0, topics: {}, wrongIds: [], attempts: [] } },
    ];
    state.turnIndex = 0;
    state.rngSeed = 42;
    state.rngIndex = 14;
  });
}

// 經 UI 人數選擇開局後，再以確定性答題/移動推進到破產；斷言明確勝者與錯題四欄。
// 人數參數化：以存檔植入對應人數的玩家（select 會立即重開新局，無法在選人後改 GPU），
// 破產路徑仍全程經 UI（擲骰→點格→答題送出→結束畫面）。
async function playToBankruptcy(page: Page, playerCount: 2 | 4) {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  // 經人數 UI 選人（驗證 select 生效）
  await page.getByLabel("玩家人數").selectOption(String(playerCount));
  await expect(page.getByText(/玩家 1/).first()).toBeVisible();
  await expect(page.getByText(/玩家 2/).first()).toBeVisible();
  if (playerCount === 4) {
    await expect(page.getByText(/玩家 4/).first()).toBeVisible();
  } else {
    await expect(page.getByText(/玩家 3/)).toHaveCount(0);
  }

  // 確定性種子：p1 GPU=1（近破產）、其餘 5 GPU；p2 的 attempts 預植一題答對以驗主題分母。
  await seedState(page, (state) => {
    const names = ["玩家 1", "玩家 2", "玩家 3", "玩家 4"];
    state.players = Array.from({ length: playerCount }, (_, i) => ({
      id: `p${i + 1}`,
      name: names[i],
      gpu: i === 0 ? 1 : 5,
      position: 0,
      skipTurns: 0,
      // 其餘玩家同分並列用：答對 1、答錯 1，以驗證 rankPlayers 並列合併與第一列顯示全部姓名；
      // 2 人局時玩家 2 即唯一勝者，不受並列斷言影響。
      stats: i === 0
        ? { correct: 1, wrong: 0, topics: { "ai-basics": 1 }, wrongIds: [], attempts: [{ questionId: "q-basics-01", given: "訓練", correct: true }] }
        : { correct: 1, wrong: 1, topics: { "ai-basics": 1 }, wrongIds: ["q-genai-01"], attempts: [{ questionId: "q-basics-01", given: "訓練", correct: true }, { questionId: "q-genai-01", given: "不知道", correct: false }] },
    }));
    state.turnIndex = 0;
  });

  await playQuizTile(page, 1);
  const quiz = page.getByRole("dialog");
  await expect(quiz).toBeVisible();
  const qtext = (await quiz.getByRole("heading", { level: 2 }).textContent()) ?? "";
  // 正解以題幹比對（接住不用 void）；故意答錯以觸發破產
  const expectedAnswer = level1Answer(qtext);
  await quiz.getByLabel("你的答案").fill("不知道");
  await quiz.getByRole("button", { name: "送出答案" }).click();
  await expect(quiz.getByText(/答錯了/)).toBeVisible();
  await quiz.getByRole("button", { name: "繼續" }).click();

  await expect(page.getByRole("heading", { name: "遊戲結束" })).toBeVisible();
  // 明確勝者：玩家 2（5 GPU）應居首且含獎盃；4 人局其餘同分者同列並列，首先顯示全部並列姓名
  const rows = page.locator(".modal-card ol.log li");
  await expect(rows.first()).toContainText("玩家 2");
  await expect(rows.first()).toContainText("🏆");
  if (playerCount === 4) {
    // 玩家 3、玩家 4 同為 5 GPU，應與玩家 2 並列在第一列
    await expect(rows.first()).toContainText("玩家 3");
    await expect(rows.first()).toContainText("玩家 4");
  }
  // 錯題回顧四欄硬斷言：題目文字、你的答案、正解內容、解析標籤
  await expect(page.getByText(/錯題回顧/)).toBeVisible();
  await expect(page.getByText(new RegExp(qtext.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))).toBeVisible();
  await expect(page.getByText(/你的答案：不知道/).first()).toBeVisible();
  await expect(page.getByText(new RegExp(`正解：${expectedAnswer.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`))).toBeVisible();
  await expect(page.getByText(/解析：/).first()).toBeVisible();
  // 主題分母：玩家 2 預植 ai-basics 1/1、genai 0/1
  await expect(page.getByText(/玩家 2：ai-basics 1\/1・genai 0\/1/)).toBeVisible();
  await page.getByRole("button", { name: "查看棋盤" }).click();
  await expect(page.getByRole("heading", { name: "遊戲結束" })).toHaveCount(0);
}

test("假 CV 全流程：擲骰→自動移動→事件結算→換手→存檔", async ({ page }) => {
  const errors = watchErrors(page);
  await freshGame(page, "/?fakeCv=1");
  await page.getByRole("button", { name: "開啟相機" }).click();
  await expect(page.getByRole("button", { name: "關閉相機" })).toBeVisible();
  await expect(page.getByRole("region", { name: "相機畫面" })).toBeVisible();
  await expect(page.getByText(/畫面只在這台裝置處理/)).toBeVisible();
  await expect(page.locator("video[aria-label='相機即時畫面']")).toBeVisible();
  // 玩家介面不出現影像技術名詞。
  await expect(page.locator("body")).not.toContainText(/ArUco|OpenCV/);

  await page.getByRole("button", { name: "擲骰" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await resolveModal(page);

  await expect(page.locator('.player[aria-current="true"]')).toContainText("玩家 2");
  expect(await page.evaluate(() => !!localStorage.getItem("monopoly-ai-save-v2"))).toBe(true);
  expect(errors).toEqual([]);
});

test("擲骰後自動走格並開啟題目面板（不需再點格位）", async ({ page }) => {
  const errors = watchErrors(page);
  await seedRollOne(page);
  await page.getByRole("button", { name: "擲骰" }).click();
  await expect(page.getByRole("button", { name: "跳過動畫" })).toBeVisible();
  await expect(page.getByRole("dialog")).toBeVisible({ timeout: 8000 });
  const saved = await readSave(page);
  expect(saved.players[0].position).toBe(saved.dice);
  expect(errors).toEqual([]);
});

test("跳過動畫：立即到位並開啟同一格面板", async ({ page }) => {
  const errors = watchErrors(page);
  await seedRollOne(page);
  await page.getByRole("button", { name: "擲骰" }).click();
  await page.getByRole("button", { name: "跳過動畫" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("button", { name: "跳過動畫" })).toHaveCount(0);
  const saved = await readSave(page);
  expect(saved.players[0].position).toBe(saved.dice);
  expect(errors).toEqual([]);
});

test("減少動態：骰子與代表物直接到位，不顯示跳過動畫", async ({ page }) => {
  const errors = watchErrors(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await seedRollOne(page);
  await page.getByRole("button", { name: "擲骰" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("button", { name: "跳過動畫" })).toHaveCount(0);
  const saved = await readSave(page);
  expect(saved.players[0].position).toBe(saved.dice);
  expect(errors).toEqual([]);
});

test("無相機：顯示中文指引，滑鼠點格與方向鍵＋Enter 都能完成移動", async ({ page }) => {
  const errors = watchErrors(page);
  await freshGame(page);

  await page.context().clearPermissions();
  await page.getByRole("button", { name: "開啟相機" }).click();
  await expect(
    page.locator(".hint-line").filter({ hasText: /不支援相機|找不到可用的相機|相機權限被拒絕/ }).first()
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "開啟相機" })).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("region", { name: "相機畫面" })).toHaveCount(0);

  await playQuizTile(page);
  await resolveModal(page);

  await page.getByRole("button", { name: "擲骰" }).click();
  await pickTile(page, 3);
  await expect(page.getByRole("dialog")).toBeVisible();
  await resolveModal(page);
  expect(errors).toEqual([]);
});

test("小地圖：點格位只移動相機，不改遊戲狀態", async ({ page }) => {
  const errors = watchErrors(page);
  await freshGame(page);
  const canvas = page.locator("canvas[aria-label^='3D 棋盤']");
  await expect(canvas).toBeVisible();
  const beforeView = await canvas.screenshot();
  const before = await page.evaluate(() => localStorage.getItem("monopoly-ai-save-v2"));

  await page.getByRole("button", { name: /檢視 題目・進階，格位 3/ }).click();
  await page.waitForTimeout(700);
  // 相機真的飛到該格：同一張畫布的前後畫面必須不同。
  expect((await canvas.screenshot()).equals(beforeView)).toBe(false);

  const after = await page.evaluate(() => localStorage.getItem("monopoly-ai-save-v2"));
  expect(after).toBe(before);
  await expect(page.getByRole("button", { name: "擲骰" })).toBeEnabled();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText(/在 GO/).first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("小地圖：移動階段點骰子落點才移動代表物", async ({ page }) => {
  const errors = watchErrors(page);
  await seedRollOne(page);
  await page.getByRole("button", { name: "擲骰" }).click();
  // dice=3，落點格 3；點小地圖落點即完成移動，其他格位只會移動相機。
  await page.getByRole("button", { name: /檢視 題目・進階，格位 3/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  const saved = await readSave(page);
  expect(saved.players[0].position).toBe(3);
  expect(errors).toEqual([]);
});

test("無 WebGL：2D 降級可抽卡、撤回並完成一整局", async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...args: unknown[]) {
      if (kind === "webgl" || kind === "webgl2") return null;
      return (original as (...a: unknown[]) => unknown).call(this, kind, ...args);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await freshGame(page);

  await expect(page.getByText(/2D 模式/)).toBeVisible();
  await expect(page.locator("[data-testid=board-3d]")).toHaveCount(0);

  // 抽卡：手動選機會格，關閉後再撤回一次，確認降級模式仍有完整卡牌與撤回。
  await page.getByRole("button", { name: "擲骰" }).click();
  await pickTile(page, 5);
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "知道了" }).click();
  await expect(page.getByRole("button", { name: "跳過特效" })).toHaveCount(0);
  await page.getByRole("button", { name: "撤回" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "知道了" }).click();
  await expect(page.getByRole("button", { name: "跳過特效" })).toHaveCount(0);

  await playToBankruptcy(page, 2);
  expect(errors).toEqual([]);
});

test("偏好減少動態效果：特效有圖示＋文字且可跳過", async ({ page }) => {
  const errors = watchErrors(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await seedRollOne(page);

  await page.getByRole("button", { name: "擲骰" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("你的答案").fill("不知道");
  await dialog.getByRole("button", { name: "送出答案" }).click();
  await expect(dialog.getByText(/答錯了/)).toBeVisible();
  await dialog.getByRole("button", { name: "繼續" }).click();

  await expect(page.getByRole("button", { name: "跳過特效" })).toBeVisible();
  await expect(page.getByText(/答錯/).first()).toBeVisible();
  // 特效有自己的時限，可能在點擊前就自動收尾；直接觸發 DOM click，兩種情況都收斂到「已消失」。
  await page.evaluate(() => {
    const button = Array.from(document.querySelectorAll("button"))
      .find((item) => item.textContent?.trim() === "跳過特效");
    button?.click();
  });
  await expect(page.getByRole("button", { name: "跳過特效" })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("暫停：經停機維護格觸發後輪到該玩家時出現「跳過本回合」並可換手", async ({ page }) => {
  const errors = watchErrors(page);
  await freshGame(page);
  // 擲骰後手動落在停機維護格 4 → 該玩家 skipTurns=1，回合先換到下一位；
  // 下一回合回到該玩家時應顯示暫停並可「跳過本回合」。
  await page.getByRole("button", { name: "擲骰" }).click();
  await pickTile(page, 4);
  await expect(page.locator(".banner")).toContainText("停機維護：暫停 1 回合");
  const afterEvent = await readSave(page);
  const skippedIdx = afterEvent.players.findIndex((p: { skipTurns: number }) => p.skipTurns > 0);
  expect(skippedIdx).toBeGreaterThanOrEqual(0);
  const skippedName = afterEvent.players[skippedIdx].name as string;
  // 推進直到輪到被暫停玩家（最多一輪）：若尚未輪到，先讓他人走一回合事件格
  for (let i = 0; i < 2; i++) {
    const saved = await readSave(page);
    if (saved.turnIndex === skippedIdx) break;
    await page.getByRole("button", { name: "擲骰" }).click();
    await pickTile(page, 2);
  }
  await expect(page.getByText(new RegExp(`${skippedName} 暫停一回合`))).toBeVisible();
  await expect(page.getByRole("button", { name: "擲骰" })).toBeDisabled();
  await page.getByRole("button", { name: "跳過本回合" }).click();
  const afterSkip = await readSave(page);
  expect(afterSkip.players[skippedIdx].skipTurns).toBe(0);
  await expect(page.getByRole("button", { name: "擲骰" })).toBeEnabled();
  expect(errors).toEqual([]);
});

test("入監：違規訓練移到監獄格，下一輪暫停並可跳過", async ({ page }) => {
  const errors = watchErrors(page);
  await freshGame(page);
  await page.getByRole("button", { name: "擲骰" }).click();
  await pickTile(page, 14);
  await expect(page.getByText(/進入監獄並暫停/)).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("monopoly-ai-save-v2") ?? "{}"));
  const jailedIdx = saved.players.findIndex((p: { skipTurns: number }) => p.skipTurns > 0);
  expect(jailedIdx).toBeGreaterThanOrEqual(0);
  expect(saved.players[jailedIdx].position).toBe(10);
  const jailedName = saved.players[jailedIdx].name as string;
  // 推進到入監者回合，驗暫停橫幅可見後跳過
  for (let i = 0; i < 2; i++) {
    const cur = await readSave(page);
    if (cur.turnIndex === jailedIdx) break;
    await page.getByRole("button", { name: "擲骰" }).click();
    await pickTile(page, 2);
  }
  await expect(page.getByText(new RegExp(`${jailedName} 暫停一回合`))).toBeVisible();
  await page.getByRole("button", { name: "跳過本回合" }).click();
  const after = await readSave(page);
  expect(after.players[jailedIdx].skipTurns).toBe(0);
  expect(errors).toEqual([]);
});

test("假 CV 落點不一致時忽略提示，手動確認可覆蓋到指定格", async ({ page }) => {
  const errors = watchErrors(page);
  // 確定性種子：freshGame 用預設種子，骰子落在格 2 的機率低；為保證不符，
  // 先植入 seedState 將當前玩家置於格 0、dice 將落在格 1（題目格），
  // 而 fakeCvTile=2 會回傳格 2（算力補給）→ 與骰子落點 1 不一致。
  // 但 freshGame 會重開局無 seed 控制；改用 seedState 並直接 goto 帶參數。
  await seedState(page, (state) => {
    state.players = [
      { id: "p1", name: "玩家 1", gpu: 3, position: 0, skipTurns: 0, stats: { correct: 0, wrong: 0, topics: {}, wrongIds: [], attempts: [] } },
      { id: "p2", name: "玩家 2", gpu: 3, position: 0, skipTurns: 0, stats: { correct: 0, wrong: 0, topics: {}, wrongIds: [], attempts: [] } },
    ];
    state.turnIndex = 0;
    state.rngSeed = 42;
    state.rngIndex = 14; // 跳過兩副牌洗牌後的下一個骰子（seed 42 第一顆為 1）
  });
  await page.goto("/?fakeCvTile=2");
  await page.reload();
  await page.getByRole("button", { name: "開啟相機" }).click();
  await page.getByRole("button", { name: "擲骰" }).click();
  // 硬斷言：不一致提示出現、仍在 MOVING（擲骰 disabled）
  await expect(page.getByText(/與骰子落點不符，已忽略/)).toBeVisible({ timeout: 5000 });
  await expect(page.getByRole("button", { name: "擲骰" })).toBeDisabled();
  // 手動確認以辨識格 2（算力補給 +2）覆蓋
  await page.getByRole("button", { name: "以目前辨識到的代表物位置確認移動" }).click();
  await expect(page.getByRole("button", { name: "擲骰" })).toBeEnabled({ timeout: 5000 });
  const saved = await readSave(page);
  // 覆蓋者（原當前玩家）應在格 2 且 GPU 3+2=5
  const mover = saved.players.find((p: { position: number }) => p.position === 2);
  expect(mover, "覆蓋後應落在格 2").toBeTruthy();
  expect(mover.gpu).toBe(5);
  expect(errors).toEqual([]);
});

test("撤回：結算後可回到答題前，重新整理後快照仍在", async ({ page }) => {
  const errors = watchErrors(page);
  await freshGame(page);
  await playQuizTile(page);
  await resolveModal(page);
  // 特效會在時限內自動消失；等它收尾再重新整理，避免和卸載中的按鈕競態。
  await expect(page.getByRole("button", { name: "跳過特效" })).toHaveCount(0);

  // 重新整理：快照與主存檔分開存放，兩者都應存活。
  await page.reload();
  await expect(page.getByRole("button", { name: "撤回" })).toBeEnabled();
  await page.getByRole("button", { name: "撤回" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  const phase = await page.evaluate(() => JSON.parse(localStorage.getItem("monopoly-ai-save-v2") ?? "{}").phase);
  expect(phase).toBe("QUIZ");
  expect(errors).toEqual([]);
});

test("完整局（2 人）：經人數選擇開局、答題推進到破產，勝者與錯題回顧明確", async ({ page }) => {
  const errors = watchErrors(page);
  await playToBankruptcy(page, 2);
  expect(errors).toEqual([]);
});

test("完整局（4 人）：經人數選擇開局、答題推進到破產，勝者與錯題回顧明確", async ({ page }) => {
  const errors = watchErrors(page);
  await playToBankruptcy(page, 4);
  expect(errors).toEqual([]);
});

test("離線操作：套件已本機安裝，斷網仍能完成一回合", async ({ page, context }) => {
  const errors = watchErrors(page);
  await freshGame(page);
  await context.setOffline(true);

  await playQuizTile(page);
  await resolveModal(page);

  await expect(page.getByRole("button", { name: "擲骰" })).toBeEnabled();
  expect(await page.evaluate(() => !!localStorage.getItem("monopoly-ai-save-v2"))).toBe(true);
  expect(errors).toEqual([]);
});
