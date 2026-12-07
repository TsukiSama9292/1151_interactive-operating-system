// Playwright E2E：五情境，失敗時非零退出（取代 prototype/tests/e2e-smoke.mjs）
import { expect, test, type Page } from "@playwright/test";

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

// 題目／卡片／算力站任何一種面板都將其結算，讓流程能繼續到下一位玩家。
async function resolveModal(page: Page) {
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const heading = await dialog.getByRole("heading", { level: 2 }).textContent();

  if (heading === "遊戲結束") return;
  if (await dialog.getByLabel("你的答案").count()) {
    await dialog.getByLabel("你的答案").fill("不知道");
    await dialog.getByRole("button", { name: "送出答案" }).click();
    await dialog.getByRole("button", { name: "就這樣送出" }).click();
  } else if (await dialog.getByRole("button", { name: "知道了" }).count()) {
    await dialog.getByRole("button", { name: "知道了" }).click();
  } else {
    const decline = dialog.getByRole("button", { name: "放棄", exact: false });
    const continueBtn = dialog.getByRole("button", { name: "繼續" });
    if (await continueBtn.count()) await continueBtn.click();
    else if (await decline.count()) await decline.click();
    else await dialog.getByRole("button", { name: /支付/ }).click();
  }
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

// 擲骰 → 移到指定填空格 → 事件面板出現；三個情境共用同一段流程。
async function playQuizTile(page: Page, index = 1) {
  await page.getByRole("button", { name: "擲骰" }).click();
  await page.getByRole("button", { name: `移動到填空格，格位 ${index}`, exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
}

test("假 CV 全流程：擲骰→自動移動→事件結算→換手→存檔", async ({ page }) => {
  const errors = watchErrors(page);
  await freshGame(page, "/?fakeCv=1");
  await page.getByRole("button", { name: "啟動辨識" }).click();
  await expect(page.getByRole("button", { name: "關閉辨識" })).toBeVisible();

  await page.getByRole("button", { name: "擲骰" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await resolveModal(page);

  await expect(page.getByText("玩家2（目前回合）")).toBeVisible();
  expect(await page.evaluate(() => !!localStorage.getItem("monopoly-ai-save-v1"))).toBe(true);
  expect(errors).toEqual([]);
});

test("無攝影機：滑鼠點格與方向鍵＋Enter 都能完成移動", async ({ page }) => {
  const errors = watchErrors(page);
  await freshGame(page);

  // 明確模擬權限被拒：遊戲仍可用滑鼠／鍵盤玩完。
  await page.context().clearPermissions();
  await page.getByRole("button", { name: "啟動辨識" }).click();
  await expect(page.getByText(/不支援攝影機|請允許攝影機/).first()).toBeVisible();

  await playQuizTile(page);
  await resolveModal(page);

  await page.getByRole("button", { name: "擲骰" }).click();
  const tile = page.getByRole("button", { name: "移動到填空格，格位 3", exact: true });
  await tile.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await resolveModal(page);

  expect(errors).toEqual([]);
});

test("無 WebGL：停用 3D 疊合但仍可完整操作一回合", async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...args: unknown[]) {
      if (kind === "webgl" || kind === "webgl2") return null;
      return (original as (...a: unknown[]) => unknown).call(this, kind, ...args);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await freshGame(page);

  await playQuizTile(page);
  await resolveModal(page);

  await expect(page.getByRole("button", { name: "擲骰" })).toBeEnabled();
  expect(errors).toEqual([]);
});

test("偏好減少動態效果：特效有圖示＋文字且可跳過", async ({ page }) => {
  const errors = watchErrors(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await freshGame(page);

  await playQuizTile(page);
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("你的答案").fill("不知道");
  await dialog.getByRole("button", { name: "送出答案" }).click();
  await dialog.getByRole("button", { name: "就這樣送出" }).click();

  await expect(page.getByRole("button", { name: "跳過特效" })).toBeVisible();
  await expect(page.getByText(/答錯/).first()).toBeVisible();
  await page.getByRole("button", { name: "跳過特效" }).click();
  await expect(page.getByRole("button", { name: "跳過特效" })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("破產結算：結束排名面板出現並可查看棋盤", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/");
  await page.evaluate(() => {
    const questions = { id: "q1", text: "測試題", answers: ["對"], level: 1, topic: "ai-basics", explanation: "說明" };
    const state = {
      phase: "QUIZ",
      players: [
        { id: "p1", name: "A", gpu: -1000, position: 0, skipTurns: 0, stations: [], stats: { correct: 0, wrong: 0, topics: {}, wrongIds: [] }, lastQuizCorrect: null },
        { id: "p2", name: "B", gpu: 1000, position: 0, skipTurns: 0, stations: [], stats: { correct: 0, wrong: 0, topics: {}, wrongIds: [] }, lastQuizCorrect: null },
      ],
      turnIndex: 0, dice: 0, rngSeed: 1, rngIndex: 0, usedQuestions: [],
      deckState: { chance: [], fate: [] }, pending: { kind: "quiz", question: questions },
      banner: null, log: [], winnerIds: [], hintUsed: false, boardSize: 24, savedAt: Date.now(),
    };
    localStorage.setItem("monopoly-ai-save-v1", JSON.stringify(state));
  });
  await page.reload();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("你的答案").fill("隨便答");
  await dialog.getByRole("button", { name: "送出答案" }).click();
  await dialog.getByRole("button", { name: "就這樣送出" }).click();

  await expect(page.getByRole("heading", { name: "遊戲結束" })).toBeVisible();
  await expect(page.getByText(/B — 1000 GPU/)).toBeVisible();
  await page.getByRole("button", { name: "查看棋盤" }).click();
  await expect(page.getByRole("heading", { name: "遊戲結束" })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("離線操作：套件已本機安裝，斷網仍能完成一回合", async ({ page, context }) => {
  const errors = watchErrors(page);
  await freshGame(page);
  await context.setOffline(true);

  await playQuizTile(page);
  await resolveModal(page);

  await expect(page.getByRole("button", { name: "擲骰" })).toBeEnabled();
  expect(await page.evaluate(() => !!localStorage.getItem("monopoly-ai-save-v1"))).toBe(true);
  expect(errors).toEqual([]);
});
