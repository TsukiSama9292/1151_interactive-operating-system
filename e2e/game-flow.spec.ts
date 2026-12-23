// Playwright E2E：20 格版情境，硬斷言（不吞錯）、失敗非零退出
import { expect, test, type Page } from "@playwright/test";
import configData from "../src/data/config.json" with { type: "json" };
import questionsData from "../src/data/questions.json" with { type: "json" };
import { CAMERA_DEFAULTS } from "../src/lib/board-space";

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

// 等 3D 素材（HDRI 的 PMREM 轉換在閒置時執行）就緒再操作；
// 未就緒時轉換可能在走格窗口期間阻塞主執行緒，吞掉後續操作。
async function waitForBoardAssets(page: Page) {
  // 以 expect.poll 在 driver 側輪詢頁面狀態：假時鐘（freezeClock）凍結頁面內 rAF／timer 時，
  // waitForFunction 的頁面內輪詢永不執行，driver 側輪詢不受影響。
  await expect.poll(async () => page.evaluate(() => {
    const stage = document.querySelector("[data-testid='board-3d']");
    if (stage !== null) return stage.getAttribute("data-assets") !== "loading";
    // 無 WebGL 降級不渲染 3D 元件，看到 2D 模式說明即視為就緒。
    return document.querySelector(".fallback-note") !== null;
  }), { timeout: 30000 }).toBe(true);
}

async function freshGame(page: Page, url = "/") {
  await page.goto(url);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await waitForBoardAssets(page);
  await expect(page.getByRole("button", { name: "擲骰" })).toBeEnabled();
}

async function openSettings(page: Page) {
  if (await page.locator("#settings-panel").count() === 0) {
    await page.getByRole("button", { name: "設定" }).click();
  }
  await expect(page.locator("#settings-panel")).toBeVisible();
}

async function openMinimap(page: Page) {
  if (await page.locator(".minimap").count() === 0) {
    await page.getByRole("button", { name: "展開小地圖" }).click();
  }
  await expect(page.locator(".minimap")).toBeVisible();
}

async function freezeClock(page: Page) {
  // 建立鏡頭只有 2 秒，假時鐘要先安裝並立即暫停，載入與截圖才不會吃掉開場。
  const frozen = new Date("2026-01-01T00:00:00Z");
  await page.clock.install({ time: frozen });
  await page.clock.pauseAt(frozen);
}

// 結算目前面板：答題先看結果再按「繼續」、抽卡按「套用效果」；遊戲結束面板直接返回。
async function resolveModal(page: Page) {
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const heading = await dialog.getByRole("heading", { level: 2 }).textContent();
  if (heading === "遊戲結束") return;
  if (await dialog.getByRole("group", { name: "選一個最合適的答案" }).count()) {
    // 情境選擇題：先選第一個選項，送出後按繼續。
    await dialog.getByRole("button", { name: /^[A-D]．/ }).first().click();
    await dialog.getByRole("button", { name: "送出答案" }).click();
    await dialog.getByRole("button", { name: "繼續" }).click();
  } else if (await dialog.getByRole("button", { name: "套用效果" }).count()) {
    // 迷因效果卡：直接套用固定效果。
    await dialog.getByRole("button", { name: "套用效果" }).click();
  } else {
    await dialog.getByRole("button", { name: "知道了" }).click();
  }
  await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 15000 });
}

async function pickTile(page: Page, index: number) {
  // 以 page.evaluate 在頁面內查格位按鈕（3D 在鍵盤選單、2D 在棋盤格內），等 enabled 後
  // 同一任務內聚焦並 click：locator 操作與獨立 Enter 往返在軟體渲染＋trace 快照下
  // 會吃光走格窗口（約 1.7 秒）；click() 觸發與 Enter 相同的按鈕激活路徑（onClick）。
  await page.evaluate(async (tileIndex) => {
    const deadline = Date.now() + 8000;
    const findButton = (): HTMLElement | undefined => {
      const scope = document.querySelector('nav[aria-label="格位鍵盤選單"]') ?? document.querySelector(".board");
      const pattern = new RegExp(`格位 ${tileIndex}(，|$|\\s)`);
      return [...(scope?.querySelectorAll('button, [role="button"]') ?? [])].find((button) =>
        pattern.test(button.getAttribute("aria-label") ?? "") || pattern.test(button.textContent.trim())
      ) as HTMLElement | undefined;
    };
    const isEnabled = (element: HTMLElement) =>
      !(element as HTMLButtonElement).disabled && element.getAttribute("aria-disabled") !== "true";
    while (true) {
      const button = findButton();
      if (button && isEnabled(button)) {
        button.focus();
        button.click();
        return;
      }
      if (Date.now() > deadline) throw new Error("格位按鈕在 8 秒內未啟用（畫面未進到 MOVING 階段？）");
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
  }, index);
}

async function playQuizTile(page: Page, index = 1) {
  await page.getByRole("button", { name: "擲骰" }).click();
  await pickTile(page, index);
  await expect(page.getByRole("dialog")).toBeVisible();
}

// 依題幹從題庫找題目與正解；全部題目都是四選一情境選擇題。
type QuizQuestion = {
  text: string;
  options: { id: string; label: string }[];
  correctOptionId: string;
};
function questionForText(text: string): QuizQuestion {
  const question = (questionsData.questions as QuizQuestion[]).find((q) => q.text === text);
  if (!question) throw new Error(`找不到題目：${text}`);
  return question;
}
function correctAnswerFor(question: QuizQuestion): string {
  const option = question.options.find((o) => o.id === question.correctOptionId);
  if (!option) throw new Error(`選擇題找不到正解選項：${question.text}`);
  return `${option.id}．${option.label}`;
}
function wrongOptionFor(question: QuizQuestion): { id: string; label: string } {
  const option = question.options.find((o) => o.id !== question.correctOptionId);
  if (!option) throw new Error(`選擇題缺少非正解選項：${question.text}`);
  return option;
}
function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// 寫入完整 v3 存檔；mutate 後可指定 rebuildDeck 以重建牌堆（避免空牌堆抽卡時洗牌不確定）。
async function seedState(page: Page, mutate: (state: Record<string, unknown>) => void, expectRollEnabled = true) {
  await page.goto("/");
  await page.evaluate((setup) => {
    const state = JSON.parse(setup);
    localStorage.setItem("monopoly-ai-save-v4", JSON.stringify(state));
  }, JSON.stringify((() => {
    const base: Record<string, unknown> = {
      phase: "WAIT_ROLL",
      players: [
        { id: "p1", name: "玩家 1", gpu: 1, position: 0, skipTurns: 0, stats: { correct: 1, wrong: 0, topics: { "ai-basics": 1 }, wrongIds: [], attempts: [{ questionId: "q-choice-01", given: "D", optionId: "D", correct: true }], wagers: { double: 0, correct: 0, wrong: 0 } } },
        { id: "p2", name: "玩家 2", gpu: 5, position: 0, skipTurns: 0, stats: { correct: 0, wrong: 0, topics: {}, wrongIds: [], attempts: [], wagers: { double: 0, correct: 0, wrong: 0 } } },
      ],
      turnIndex: 0, turnSeq: 0, dice: 0, rngSeed: 42, rngIndex: 0, usedQuestions: ["q-choice-01"],
      deckState: { chance: [], fate: [] }, pending: null, banner: null, log: [],
      winnerIds: [], boardSize: 20, savedAt: Date.now(),
    };
    mutate(base);
    // 銀行制：存檔必須滿足「玩家持有 + 銀行 = 總量」，種子依 mutate 後的玩家 GPU 重算。
    const held = (base.players as { gpu: number }[]).reduce((sum, p) => sum + p.gpu, 0);
    base.bank = configData.gpuTotal - held;
    return base;
  })()));
  await page.reload();
  if (expectRollEnabled) {
    await waitForBoardAssets(page);
    await expect(page.getByRole("button", { name: "擲骰" })).toBeEnabled();
  }
}

async function readSave(page: Page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem("monopoly-ai-save-v4") ?? "{}"));
}

// 固定第一顆骰為 1（seed 42、rngIndex 14）：從 GO 出發自動走到格 1（題目・基礎）。
async function seedRollOne(page: Page) {
  await seedState(page, (state) => {
    state.players = [
      { id: "p1", name: "玩家 1", gpu: 3, position: 0, skipTurns: 0, stats: { correct: 0, wrong: 0, topics: {}, wrongIds: [], attempts: [], wagers: { double: 0, correct: 0, wrong: 0 } } },
      { id: "p2", name: "玩家 2", gpu: 3, position: 0, skipTurns: 0, stats: { correct: 0, wrong: 0, topics: {}, wrongIds: [], attempts: [], wagers: { double: 0, correct: 0, wrong: 0 } } },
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
  // 經齒輪設定的人數選單選人（驗證 select 生效）
  await openSettings(page);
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
        ? { correct: 1, wrong: 0, topics: { "ai-basics": 1 }, wrongIds: [], attempts: [{ questionId: "q-choice-01", given: "D", optionId: "D", correct: true }], wagers: { double: 0, correct: 0, wrong: 0 } }
        : { correct: 1, wrong: 1, topics: { "ai-basics": 1 }, wrongIds: ["q-choice-05"], attempts: [{ questionId: "q-choice-01", given: "D", optionId: "D", correct: true }, { questionId: "q-choice-05", given: "B", optionId: "B", correct: false }], wagers: { double: 0, correct: 0, wrong: 0 } },
    }));
    state.turnIndex = 0;
  });

  await playQuizTile(page, 1);
  const quiz = page.getByRole("dialog");
  await expect(quiz).toBeVisible();
  const qtext = (await quiz.getByRole("heading", { level: 2 }).textContent()) ?? "";
  // 故意選錯選項以觸發破產；正解與「你的答案」都從題庫取。
  const question = questionForText(qtext);
  const expectedAnswer = correctAnswerFor(question);
  const wrong = wrongOptionFor(question);
  const givenText = `${wrong.id}．${wrong.label}`;
  await quiz.getByRole("button", { name: new RegExp(`^${wrong.id}．`) }).click();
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
  await expect(page.getByText(new RegExp(`你的答案：${escapeRegex(givenText)}`)).first()).toBeVisible();
  await expect(page.getByText(new RegExp(`正解：${escapeRegex(expectedAnswer)}`)).first()).toBeVisible();
  await expect(page.getByText(/解析：/).first()).toBeVisible();
  // 主題分母：玩家 2 預植 ai-basics 1/1、genai 0/1
  await expect(page.getByText(/玩家 2：ai-basics 1\/1・genai 0\/1/)).toBeVisible();
  await page.getByRole("button", { name: "查看棋盤" }).click();
  await expect(page.getByRole("heading", { name: "遊戲結束" })).toHaveCount(0);
}

test("假 CV 全流程：擲骰→自動移動→答題結算→換手→存檔", async ({ page }) => {
  const errors = watchErrors(page);
  // 固定種子與起始玩家：新局種子取當下時間，起始玩家會隨時間變動，不能假設一定是玩家 1。
  await seedState(page, (state) => {
    // 答錯只扣 1 GPU，不能讓起始 1 GPU 的玩家 1 立刻破產而留在遊戲結束面板。
    for (const player of state.players as { gpu: number }[]) player.gpu = 3;
    state.rngSeed = 42;
    state.rngIndex = 14;
  });
  await page.goto("/?fakeCv=1");
  await waitForBoardAssets(page);
  await expect(page.getByRole("button", { name: "擲骰" })).toBeEnabled();
  await page.getByRole("button", { name: "開啟相機" }).click();
  await expect(page.getByRole("button", { name: "關閉相機" })).toBeVisible();
  await expect(page.getByRole("region", { name: "相機畫面" })).toBeVisible();
  await expect(page.getByText(/畫面只在這台裝置處理/)).toBeVisible();
  await expect(page.locator("video[aria-label='相機即時畫面']")).toBeVisible();
  // 玩家介面不出現影像技術名詞。
  await expect(page.locator("body")).not.toContainText(/ArUco|OpenCV/);

  await page.getByRole("button", { name: "擲骰" }).click();
  // 種子 42／rngIndex 14 的第一顆骰為 1：自動走到格 1（題目・基礎）開答題面板。
  await expect(page.getByRole("dialog")).toBeVisible({ timeout: 15000 });
  await resolveModal(page);

  await expect(page.locator('.player[aria-current="true"]')).toContainText("玩家 2");
  expect(await page.evaluate(() => !!localStorage.getItem("monopoly-ai-save-v4"))).toBe(true);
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
  // 動畫期間撤回與其他行動禁用（不顯示動畫提示）：等待與點擊在頁面內一次完成，
  // 逐次 Playwright 往返會超過走格動畫窗口。
  await page.evaluate(async () => {
    const deadline = Date.now() + 5000;
    const findButton = (label: string) =>
      [...document.querySelectorAll("button")].find((button) => button.textContent.trim() === label);
    while (Date.now() < deadline) {
      const undo = findButton("撤回");
      const skip = findButton("跳過動畫");
      if (undo?.disabled && skip) {
        skip.click();
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    throw new Error("動畫期間未進入撤回禁用狀態");
  });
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
  test.setTimeout(90000);
  const errors = watchErrors(page);
  await freshGame(page);

  await page.context().clearPermissions();
  await page.getByRole("button", { name: "開啟相機" }).click();
  await expect(
    page.locator(".hint-line").filter({ hasText: /不支援相機|找不到可用的相機|相機權限被拒絕|無法開啟相機/ }).first()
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
  await openMinimap(page);
  await page.getByRole("button", { name: "顯示玩家詳情" }).click();
  const beforeView = await canvas.screenshot();
  const before = await page.evaluate(() => localStorage.getItem("monopoly-ai-save-v4"));

  await page.getByRole("button", { name: /檢視 題目・進階，格位 3/ }).click();
  await page.waitForTimeout(700);
  // 相機真的飛到該格：同一張畫布的前後畫面必須不同。
  expect((await canvas.screenshot()).equals(beforeView)).toBe(false);

  const after = await page.evaluate(() => localStorage.getItem("monopoly-ai-save-v4"));
  expect(after).toBe(before);
  await expect(page.getByRole("button", { name: "擲骰" })).toBeEnabled();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText(/在 GO/).first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("小地圖：移動階段點骰子落點才移動代表物", async ({ page }) => {
  const errors = watchErrors(page);
  await seedRollOne(page);
  await openMinimap(page);
  await page.getByRole("button", { name: "擲骰" }).click();
  // dice=3，落點格 3；點小地圖落點即完成移動，其他格位只會移動相機。
  // 頁面內等 MOVING 後同任務點擊：locator 點擊的可操作性等待會讓走格先完成並開對話框攔截點擊。
  await page.evaluate(async () => {
    const deadline = Date.now() + 8000;
    while (true) {
      const phase = JSON.parse(localStorage.getItem("monopoly-ai-save-v4") ?? "{}").phase;
      const cell = document.querySelector<HTMLButtonElement>('.minimap button[data-index="3"]');
      if (phase === "MOVING" && cell) {
        cell.click();
        return;
      }
      if (Date.now() > deadline) throw new Error("移動階段未及時點到落點");
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
  });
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
  await dialog.getByRole("button", { name: "套用效果" }).click();
  await expect(page.getByRole("button", { name: "跳過特效" })).toHaveCount(0);
  await page.getByRole("button", { name: "撤回" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await dialog.getByRole("button", { name: "套用效果" }).click();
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
  const qtext = (await dialog.getByRole("heading", { level: 2 }).textContent()) ?? "";
  const question = questionForText(qtext);
  const wrong = wrongOptionFor(question);
  await dialog.getByRole("button", { name: new RegExp(`^${wrong.id}．`) }).click();
  await dialog.getByRole("button", { name: "送出答案" }).click();
  await expect(dialog.getByText(/答錯了/)).toBeVisible();
  // 特效在按「繼續」結算時才觸發且時限僅 500ms：點擊前先在頁面內裝 MutationObserver
  // 捕捉瞬態出現，事後輪詢在慢速環境會錯過（CDP 往返本身就超過時限）。
  await page.evaluate(() => {
    const win = window as unknown as { __fxSeen?: boolean };
    win.__fxSeen = false;
    const check = () => {
      if ([...document.querySelectorAll("button")].some((item) => item.textContent?.trim() === "跳過特效")) {
        win.__fxSeen = true;
      }
    };
    check();
    new MutationObserver(check).observe(document.body, { childList: true, subtree: true });
  });
  await dialog.getByRole("button", { name: "繼續" }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __fxSeen?: boolean }).__fxSeen === true), { timeout: 10000 }).toBe(true);
  await expect(page.getByText(/答錯/).first()).toBeVisible();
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
  test.setTimeout(90000);
  const errors = watchErrors(page);
  await freshGame(page);
  await page.getByRole("button", { name: "擲骰" }).click();
  await pickTile(page, 14);
  await expect(page.getByText(/進入監獄並暫停/)).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("monopoly-ai-save-v4") ?? "{}"));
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
      { id: "p1", name: "玩家 1", gpu: 3, position: 0, skipTurns: 0, stats: { correct: 0, wrong: 0, topics: {}, wrongIds: [], attempts: [], wagers: { double: 0, correct: 0, wrong: 0 } } },
      { id: "p2", name: "玩家 2", gpu: 3, position: 0, skipTurns: 0, stats: { correct: 0, wrong: 0, topics: {}, wrongIds: [], attempts: [], wagers: { double: 0, correct: 0, wrong: 0 } } },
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
  const phase = await page.evaluate(() => JSON.parse(localStorage.getItem("monopoly-ai-save-v4") ?? "{}").phase);
  expect(phase).toBe("QUIZ");
  expect(errors).toEqual([]);
});

test("完整局（2 人）：經人數選擇開局、答題推進到破產，勝者與錯題回顧明確", async ({ page }) => {
  test.setTimeout(120000);
  const errors = watchErrors(page);
  await playToBankruptcy(page, 2);
  expect(errors).toEqual([]);
});

test("完整局（4 人）：經人數選擇開局、答題推進到破產，勝者與錯題回顧明確", async ({ page }) => {
  test.setTimeout(120000);
  const errors = watchErrors(page);
  await playToBankruptcy(page, 4);
  expect(errors).toEqual([]);
});

test("TileNav：鍵盤聚焦時格位選單展開可見", async ({ page }) => {
  const errors = watchErrors(page);
  await seedRollOne(page);
  await page.getByRole("button", { name: "擲骰" }).click();
  // 等按鈕 enabled（MOVING 已提交）再聚焦；走 page.evaluate 避開 locator 可操作性等待吃掉走格窗口。
  const expandedHeight = await page.evaluate(async () => {
    const scope = document.querySelector('nav[aria-label="格位鍵盤選單"]');
    const button = [...(scope?.querySelectorAll("button") ?? [])].find((candidate) =>
      candidate.textContent.trim().endsWith("格位 1")
    ) as HTMLButtonElement | undefined;
    if (!button) throw new Error("找不到格位 1 按鈕");
    const deadline = Date.now() + 8000;
    while (button.disabled) {
      if (Date.now() > deadline) throw new Error("格位按鈕在 8 秒內未啟用");
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    button.focus();
    // 同步量測：走格結束或對話框搶焦點後選單會收起，隔著往返量測會錯過展開瞬間。
    return scope?.getBoundingClientRect().height ?? 0;
  });
  expect(expandedHeight, "聚焦後選單應展開").toBeGreaterThan(40);
  expect(errors).toEqual([]);
});

test("畫質偏好：選擇後重載保留，壞值回到自動", async ({ page }) => {
  const errors = watchErrors(page);
  await freshGame(page);
  await openSettings(page);
  await page.getByLabel("畫質").selectOption("low");
  await expect(page.locator("#settings-panel")).toHaveCount(0);
  await openSettings(page);
  await expect(page.getByLabel("畫質")).toHaveValue("low");
  await page.reload();
  await openSettings(page);
  await expect(page.getByLabel("畫質")).toHaveValue("low");
  await page.evaluate(() => localStorage.setItem("monopoly-ai-quality-v1", "壞掉的存檔內容"));
  await page.reload();
  await openSettings(page);
  await expect(page.getByLabel("畫質")).toHaveValue("auto");
  expect(errors).toEqual([]);
});

// ---------- 工單 12：全幅舞台、浮層與建立鏡頭 ----------

interface ElementBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

type Bounds = Pick<ElementBox, "left" | "top" | "right" | "bottom">;

// 量測舞台與所有浮層的實際版面；中央 60% 必須留給棋盤本體。
async function stageLayout(page: Page) {
  return page.evaluate(() => {
    const box = (node: Element | null) => {
      if (!node) return null;
      const rect = node.getBoundingClientRect();
      return {
        left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom,
        width: rect.width, height: rect.height,
      };
    };
    const players = Array.from(document.querySelectorAll(".player")).map(box).filter(Boolean);
    return {
      scrollWidth: document.documentElement.scrollWidth,
      topbar: box(document.querySelector(".topbar")),
      stage: box(document.querySelector(".stage")),
      board3d: box(document.querySelector("[data-testid=board-3d]")),
      turn: box(document.querySelector(".turn-banner")),
      players,
      minimap: box(document.querySelector(".minimap")),
      action: box(document.querySelector(".action-zone")),
      log: box(document.querySelector(".log-panel:not([hidden])")),
      tools: box(document.querySelector(".board-tools")),
      mapTools: box(document.querySelector(".map-tools")),
    };
  });
}

for (const viewport of [{ width: 1600, height: 1000 }, { width: 1024, height: 768 }]) {
  test(`全幅舞台 ${viewport.width}×${viewport.height}：畫布鋪滿視窗，浮層不遮中央 60%`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.setViewportSize(viewport);
    await freshGame(page);
    await expect(page.locator("[data-testid=board-3d] canvas")).toBeVisible();
    // 等建立鏡頭播完，量到的是玩家實際看到的定位。
    await expect(page.getByRole("button", { name: "跳過開場" })).toHaveCount(0, { timeout: 8000 });

    const layout = await stageLayout(page);
    expect(layout.scrollWidth, "不得出現橫向捲動").toBe(viewport.width);
    expect(layout.stage, "舞台必須存在").not.toBeNull();
    expect(layout.topbar).not.toBeNull();
    // 舞台從頂部列下緣起、鋪滿剩餘視窗；3D 畫布與舞台同尺寸。
    expect(Math.round(layout.stage!.left)).toBe(0);
    expect(Math.round(layout.stage!.width)).toBe(viewport.width);
    expect(Math.round(layout.stage!.top)).toBe(Math.round(layout.topbar!.bottom));
    expect(Math.round(layout.stage!.height)).toBe(Math.round(viewport.height - layout.topbar!.height));
    expect(Math.round(layout.board3d!.width)).toBe(viewport.width);
    expect(Math.round(layout.board3d!.height)).toBe(Math.round(layout.stage!.height));

    // 中央 60% 是保留區：任何浮層都不得侵入，浮層也不能互相重疊。
    const safe = {
      left: viewport.width * 0.2, top: viewport.height * 0.2,
      right: viewport.width * 0.8, bottom: viewport.height * 0.8,
    };
    const intersects = (a: Bounds, b: Bounds) =>
      a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    const overlays = [
      layout.turn, ...layout.players, layout.minimap, layout.action, layout.log, layout.tools, layout.mapTools,
    ].filter((item): item is ElementBox => item !== null);
    expect(overlays.length, "至少要量到回合列、玩家卡與行動列").toBeGreaterThanOrEqual(3);
    for (const overlay of overlays) {
      expect(intersects(overlay, safe), `浮層侵入中央 60%：${JSON.stringify(overlay)}`).toBe(false);
    }
    // 浮層彼此也不得重疊（文字互相蓋住）。
    for (const a of overlays) {
      for (const b of overlays) {
        if (a === b) continue;
        expect(intersects(a, b), `浮層互相重疊：${JSON.stringify(a)} / ${JSON.stringify(b)}`).toBe(false);
      }
    }

    // 事件紀錄在小螢幕預設收起；展開後同樣不得侵入保留區。
    if (layout.log === null) {
      await page.getByRole("button", { name: "展開事件紀錄" }).click();
      await expect(page.locator(".log-panel:not([hidden])")).toBeVisible();
      const opened = await stageLayout(page);
      expect(opened.log).not.toBeNull();
      expect(intersects(opened.log!, safe), `展開的事件紀錄侵入中央 60%：${JSON.stringify(opened.log)}`).toBe(false);
      await page.getByRole("button", { name: "收起事件紀錄" }).click();
      await expect(page.getByRole("button", { name: "展開事件紀錄" })).toBeVisible();
    }

    // 小地圖預設收起；展開後同樣不得侵入中央 60% 或壓住行動列。
    expect(layout.minimap).toBeNull();
    await page.getByRole("button", { name: "展開小地圖" }).click();
    await expect(page.locator(".minimap")).toBeVisible();
    const mapOpened = await stageLayout(page);
    expect(mapOpened.minimap).not.toBeNull();
    expect(intersects(mapOpened.minimap!, safe), `展開的小地圖侵入中央 60%：${JSON.stringify(mapOpened.minimap)}`).toBe(false);
    expect(intersects(mapOpened.minimap!, mapOpened.action!), "小地圖與行動列重疊").toBe(false);
    await page.getByRole("button", { name: "收合小地圖" }).click();
    await expect(page.getByRole("button", { name: "展開小地圖" })).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test("建立鏡頭：載入後播放，可點「跳過開場」立即定位", async ({ page }) => {
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 1600, height: 1000 });
  // 凍結頁面時鐘：開場只有 2 秒，慢載入或截圖時間不該讓斷言錯過它。
  await freezeClock(page);
  await freshGame(page);
  const skip = page.getByRole("button", { name: "跳過開場" });
  await expect(skip).toBeVisible();
  const canvas = page.locator("[data-testid=board-3d] canvas");
  await expect(canvas).toBeVisible();
  // 先推進 120ms，讓畫布畫出開場中的畫面再截圖。
  await page.clock.runFor(120);
  const opening = await canvas.screenshot();
  await skip.dispatchEvent("click");
  await expect(skip).toHaveCount(0);
  // 跳過後鏡頭真的換了位置：同一張畫布的畫面必須不同。
  await page.clock.runFor(120);
  expect((await canvas.screenshot()).equals(opening)).toBe(false);
  await expect(page.getByRole("button", { name: "擲骰" })).toBeEnabled();
  expect(errors).toEqual([]);
});

test("建立鏡頭：2 秒後自動交還操作，不需點跳過", async ({ page }) => {
  // 假時鐘 runFor 會同步快轉每一幀 rAF，軟體渲染下單幀耗時使總時長遠超預設 30 秒。
  test.setTimeout(90000);
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 1600, height: 1000 });
  await freezeClock(page);
  await freshGame(page);
  const skip = page.getByRole("button", { name: "跳過開場" });
  await expect(skip).toBeVisible();
  await page.clock.runFor(CAMERA_DEFAULTS.introDurationMs + 120);
  await page.clock.resume();
  await expect(skip).toHaveCount(0);
  await expect(page.getByRole("button", { name: "擲骰" })).toBeEnabled();
  expect(errors).toEqual([]);
});

test("減少動態：不播建立鏡頭、不顯示跳過，直接定位", async ({ page }) => {
  const errors = watchErrors(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1600, height: 1000 });
  await freshGame(page);
  await expect(page.locator("[data-testid=board-3d] canvas")).toBeVisible();
  await page.waitForTimeout(400);
  await expect(page.getByRole("button", { name: "跳過開場" })).toHaveCount(0);
  expect(errors).toEqual([]);
});

async function waitForAssets(page: Page, status: "ready" | "fallback") {
  // 素材在背景載入；遊戲從第一幀就可玩，測試等管線回報最終狀態。
  await expect(page.locator("[data-testid=board-3d]")).toHaveAttribute("data-assets", status, {
    timeout: 30_000,
  });
}

test("3D 素材：全部載入後 data-assets=ready，進度提示消失", async ({ page }) => {
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 1600, height: 1000 });
  await freshGame(page);
  await waitForAssets(page, "ready");
  await expect(page.locator(".board-assets")).toHaveCount(0);
  await expect(page.locator("[data-testid=board-3d] canvas")).toBeVisible();
  expect(errors).toEqual([]);
});

test("3D 素材載入失敗：保留替代模型、顯示提示，仍可擲骰答題", async ({ page }) => {
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.route("**/assets/models/**", (route) => route.abort());
  await freshGame(page);
  await waitForAssets(page, "fallback");
  await expect(page.getByText("部分 3D 素材未載入，已使用替代模型。")).toBeVisible();

  await playQuizTile(page);
  await resolveModal(page);
  await expect(page.getByRole("button", { name: "擲骰" })).toBeEnabled();

  // 模型請求被攔截，瀏覽器一定會留下網路錯誤；只要求沒有其他未處理的例外。
  expect(errors.filter((message) => !message.includes("net::ERR_FAILED"))).toEqual([]);
});

test("迷因卡加碼連續流程並推進到破產結算", async ({ page }) => {
  const errors = watchErrors(page);
  // 植入：p1 在機會格前一張、指定機會卡 card-meme-06（固定 +2 GPU）。
  await seedState(page, (state) => {
    const blank = { correct: 0, wrong: 0, topics: {}, wrongIds: [], attempts: [], wagers: { double: 0, correct: 0, wrong: 0 } };
    state.players = [
      { id: "p1", name: "玩家 1", gpu: 3, position: 4, skipTurns: 0, stats: structuredClone(blank) },
      { id: "p2", name: "玩家 2", gpu: 3, position: 0, skipTurns: 0, stats: structuredClone(blank) },
    ];
    state.turnIndex = 0;
    state.rngSeed = 42;
    state.rngIndex = 14;
    state.deckState = { chance: ["card-meme-06"], fate: [] };
  });

  // 擲骰後手動落在機會格（格 5）抽卡，按「套用效果」直接結算（無選項、無危機）。
  await page.getByRole("button", { name: "擲骰" }).click();
  await pickTile(page, 5);
  const cardDialog = page.getByRole("dialog");
  await expect(cardDialog).toBeVisible({ timeout: 30000 });
  await cardDialog.getByRole("button", { name: "套用效果" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 15000 });
  await expect(page.locator(".banner")).toContainText(/\+2 GPU/);

  const afterCard = await readSave(page);
  expect(afterCard.sharedRisk).toBeUndefined();
  expect(afterCard.deckState.crisis).toBeUndefined();
  expect(afterCard.players[0].gpu).toBe(5);

  // 下一回合（p2）答題加碼：選「算力加碼」並答對。
  await playQuizTile(page, 1);
  const quiz = page.getByRole("dialog");
  const qtext = (await quiz.getByRole("heading", { level: 2 }).textContent()) ?? "";
  const question = questionForText(qtext);
  await quiz.getByRole("radio", { name: /算力加碼/ }).check();
  await quiz.getByRole("button", { name: new RegExp(`^${question.correctOptionId}．`) }).click();
  await quiz.getByRole("button", { name: "送出答案" }).click();
  await expect(quiz.getByText(/加碼答對/)).toBeVisible();
  await quiz.getByRole("button", { name: "繼續" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  const afterQuiz = await readSave(page);
  expect(afterQuiz.players[1].stats.wagers.double).toBe(1);
  expect(afterQuiz.players[1].stats.wagers.correct).toBe(1);
  const held = afterQuiz.players.reduce((sum: number, p: { gpu: number }) => sum + p.gpu, 0);
  expect(held + afterQuiz.bank).toBe(configData.gpuTotal);

  // 同一局推進到勝負結算：p1 壓到 1 GPU（銀行等量回補），答錯 -1 破產，玩家 2 勝出。
  await page.evaluate((gpuTotal) => {
    const state = JSON.parse(localStorage.getItem("monopoly-ai-save-v4") ?? "{}");
    state.players[0].gpu = 1;
    const heldNow = state.players.reduce((sum: number, p: { gpu: number }) => sum + p.gpu, 0);
    state.bank = gpuTotal - heldNow;
    localStorage.setItem("monopoly-ai-save-v4", JSON.stringify(state));
  }, configData.gpuTotal);
  await page.reload();
  await waitForBoardAssets(page);
  await playQuizTile(page, 1);
  const finalQuiz = page.getByRole("dialog");
  const finalText = (await finalQuiz.getByRole("heading", { level: 2 }).textContent()) ?? "";
  const finalQuestion = questionForText(finalText);
  const finalWrong = wrongOptionFor(finalQuestion);
  await finalQuiz.getByRole("button", { name: new RegExp(`^${finalWrong.id}．`) }).click();
  await finalQuiz.getByRole("button", { name: "送出答案" }).click();
  await finalQuiz.getByRole("button", { name: "繼續" }).click();
  await expect(page.getByRole("heading", { name: "遊戲結束" })).toBeVisible({ timeout: 30000 });
  await expect(page.getByRole("dialog")).toContainText("玩家 2");
  expect(errors).toEqual([]);
});

test("命運卡負效果扣至破產：套用後立即結束並結算勝負", async ({ page }) => {
  const errors = watchErrors(page);
  // 植入：p1 在命運格前一張、只剩 2 GPU，指定命運卡 card-meme-12（固定 −2 GPU）。
  await seedState(page, (state) => {
    const blank = { correct: 0, wrong: 0, topics: {}, wrongIds: [], attempts: [], wagers: { double: 0, correct: 0, wrong: 0 } };
    state.players = [
      { id: "p1", name: "玩家 1", gpu: 2, position: 14, skipTurns: 0, stats: structuredClone(blank) },
      { id: "p2", name: "玩家 2", gpu: 5, position: 0, skipTurns: 0, stats: structuredClone(blank) },
    ];
    state.turnIndex = 0;
    state.rngSeed = 42;
    state.rngIndex = 14;
    state.deckState = { chance: [], fate: ["card-meme-12"] };
  });

  await page.getByRole("button", { name: "擲骰" }).click();
  await pickTile(page, 15);
  const cardDialog = page.getByRole("dialog");
  await expect(cardDialog).toBeVisible({ timeout: 30000 });
  await expect(cardDialog.locator(".card-deck")).toContainText("命運卡");
  await cardDialog.getByRole("button", { name: "套用效果" }).click();

  // 破產立即結束：遊戲結束面板出現且玩家 2 勝出，橫幅保留效果與破產資訊。
  await expect(page.getByRole("heading", { name: "遊戲結束" })).toBeVisible({ timeout: 30000 });
  const over = page.getByRole("dialog");
  await expect(over).toContainText("玩家 2");
  const banner = page.locator(".banner");
  await expect(banner).toContainText(/破產/);
  const after = await readSave(page);
  expect(after.phase).toBe("GAME_OVER");
  expect(after.players[0].gpu).toBe(0);
  expect(errors).toEqual([]);
});

test("銀行沒有 GPU 可以發放時立即結算，結束面板說明原因", async ({ page }) => {
  const errors = watchErrors(page);
  // 植入：銀行只剩 1 GPU（p1 3、p2 26），p1 答對即把銀行領空。
  await seedState(page, (state) => {
    const blank = { correct: 0, wrong: 0, topics: {}, wrongIds: [], attempts: [], wagers: { double: 0, correct: 0, wrong: 0 } };
    state.players = [
      { id: "p1", name: "玩家 1", gpu: 3, position: 0, skipTurns: 0, stats: structuredClone(blank) },
      { id: "p2", name: "玩家 2", gpu: 26, position: 0, skipTurns: 0, stats: structuredClone(blank) },
    ];
  });

  await playQuizTile(page, 1);
  const quiz = page.getByRole("dialog");
  const question = questionForText((await quiz.getByRole("heading", { level: 2 }).textContent()) ?? "");
  await quiz.getByRole("button", { name: new RegExp(`^${question.correctOptionId}．`) }).click();
  await quiz.getByRole("button", { name: "送出答案" }).click();
  await quiz.getByRole("button", { name: "繼續" }).click();

  await expect(page.getByRole("heading", { name: "遊戲結束" })).toBeVisible({ timeout: 30000 });
  await expect(page.getByRole("dialog")).toContainText("銀行沒有 GPU 可以發放了，立即結算");
  await expect(page.locator(".banner")).toContainText("銀行沒有 GPU 可以發放了，遊戲結束");
  const after = await readSave(page);
  expect(after.phase).toBe("GAME_OVER");
  expect(after.bank).toBe(0);
  expect(after.winnerIds).toEqual(["p2"]);
  expect(errors).toEqual([]);
});

test("離線操作：套件已本機安裝，斷網仍能完成一回合", async ({ page, context }) => {
  const errors = watchErrors(page);
  await freshGame(page);
  // 先讓 3D 素材載完，才能證明斷網後遊戲本身不需再連網。
  await waitForAssets(page, "ready");
  await context.setOffline(true);

  await playQuizTile(page);
  await resolveModal(page);

  await expect(page.getByRole("button", { name: "擲骰" })).toBeEnabled();
  expect(await page.evaluate(() => !!localStorage.getItem("monopoly-ai-save-v4"))).toBe(true);
  expect(errors).toEqual([]);
});
