// @vitest-environment jsdom
// Vitest + Testing Library：完整回合操作流程（工單 03）
import { beforeEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import Game from "../components/Game";
import { board, cards, config, questions } from "../lib/data";
import { PHASE, attachBoard, createGame } from "../lib/core";
import * as storage from "../lib/storage";
import { snapshotOf } from "../lib/undo";
import type { GameState, Player } from "../lib/types";

beforeEach(() => {
  localStorage.clear();
  cleanup();
});

async function answerCurrentQuiz(value?: string) {
  const dialog = await screen.findByRole("dialog");
  const text = within(dialog).getByRole("heading", { level: 2 }).textContent ?? "";
  const question = questions.questions.find((q) => q.text === text);
  fireEvent.change(within(dialog).getByLabelText("你的答案"), {
    target: { value: value ?? question?.answers[0] ?? "" },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "送出答案" }));
  return question;
}

test("擲骰 → 手動選格 → 答對 → 換手且 GPU 增加", async () => {
  render(<Game />);
  const roll = await screen.findByRole("button", { name: "擲骰" });

  fireEvent.click(roll);
  expect(roll).toHaveProperty("disabled", true);
  fireEvent.click(screen.getByRole("button", { name: /移動到題目・基礎，格位 1，/ }));

  const dialog = await screen.findByRole("dialog");
  const text = within(dialog).getByRole("heading", { level: 2 }).textContent ?? "";
  const question = questions.questions.find((q) => q.text === text);
  expect(question, `找不到題目：${text}`).toBeTruthy();

  fireEvent.change(within(dialog).getByLabelText("你的答案"), {
    target: { value: question!.answers[0] },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "送出答案" }));

  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByText(/答對 1・答錯 0/)).toBeTruthy();
  expect(screen.getByText(/（目前回合）/)).toBeTruthy();
});

test("答錯即結算並顯示解析（不只靠顏色）", async () => {
  render(<Game />);
  fireEvent.click(await screen.findByRole("button", { name: "擲骰" }));
  fireEvent.click(screen.getByRole("button", { name: /移動到題目・基礎，格位 1，/ }));

  const dialog = await screen.findByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText("你的答案"), { target: { value: "一定不對的答案" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "送出答案" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByText(/答對 0・答錯 1/)).toBeTruthy();
  expect(document.body.textContent).toContain("答錯");
});

test("動畫播放期間其他行動禁用並顯示原因；無相機時給出指引", async () => {
  render(<Game />);
  await screen.findByRole("button", { name: "擲骰" });

  fireEvent.click(screen.getByRole("button", { name: "開啟相機" }));
  await waitFor(() => {
    expect(screen.getAllByText(/不支援相機|找不到可用的相機|相機權限被拒絕/).length).toBeGreaterThan(0);
  });

  fireEvent.click(screen.getByRole("button", { name: "擲骰" }));
  expect(screen.getByRole("button", { name: "以目前辨識到的代表物位置確認移動" })).toHaveProperty("disabled", true);
  expect(screen.getByRole("button", { name: "開啟相機" })).toHaveProperty("disabled", true);
  expect(screen.getByText(/動畫播放中：其他行動先暫停/)).toBeTruthy();
  expect(screen.getByRole("button", { name: "跳過動畫" })).toBeTruthy();
});

test("相機全幅視圖：點擊後才開啟、aria-pressed 同步、關閉後隱藏", async () => {
  window.history.replaceState({}, "", "/?fakeCv=1");
  try {
    render(<Game />);
    const open = await screen.findByRole("button", { name: "開啟相機" });
    expect(open.getAttribute("aria-pressed")).toBe("false");
    expect(screen.queryByRole("region", { name: "相機畫面" })).toBeNull();

    fireEvent.click(open);
    const close = await screen.findByRole("button", { name: "關閉相機" });
    expect(close.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("region", { name: "相機畫面" })).toBeTruthy();
    expect(screen.getByText(/畫面只在這台裝置處理/)).toBeTruthy();
    // 玩家介面不出現影像技術名詞。
    expect(screen.queryByText(/ArUco|OpenCV/)).toBeNull();

    fireEvent.click(close);
    const reopened = await screen.findByRole("button", { name: "開啟相機" });
    expect(reopened.getAttribute("aria-pressed")).toBe("false");
    expect(screen.queryByRole("region", { name: "相機畫面" })).toBeNull();
  } finally {
    window.history.replaceState({}, "", "/");
  }
});

test("相機權限只在使用者點擊後索取；拒絕時給出中文指引且不中斷遊戲", async () => {
  const getUserMedia = vi.fn().mockRejectedValue(
    Object.assign(new Error("denied"), { name: "NotAllowedError" })
  );
  const original = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia },
  });
  try {
    render(<Game />);
    await screen.findByRole("button", { name: "開啟相機" });
    expect(getUserMedia).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "開啟相機" }));
    await waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(1));
    await waitFor(() => {
      expect(screen.getAllByText(/相機權限被拒絕/).length).toBeGreaterThan(0);
    });
    expect(screen.getByRole("button", { name: "開啟相機" }).getAttribute("aria-pressed")).toBe("false");
    expect(screen.queryByRole("region", { name: "相機畫面" })).toBeNull();
    expect(screen.getByRole("button", { name: "擲骰" })).toHaveProperty("disabled", false);
  } finally {
    if (original) Object.defineProperty(navigator, "mediaDevices", original);
    else delete (navigator as { mediaDevices?: unknown }).mediaDevices;
  }
});

test("清除存檔後回到新遊戲初始狀態", async () => {
  render(<Game />);
  fireEvent.click(await screen.findByRole("button", { name: "擲骰" }));
  expect(screen.getByRole("button", { name: "擲骰" })).toHaveProperty("disabled", true);

  fireEvent.click(screen.getByRole("button", { name: "清除存檔" }));
  expect(await screen.findByRole("button", { name: "擲骰" })).toHaveProperty("disabled", false);
  expect(localStorage.getItem("monopoly-ai-save-v2")).toBeTruthy();
});

test("重新掛載後從 localStorage 續玩", async () => {
  const first = render(<Game />);
  fireEvent.click(await screen.findByRole("button", { name: "擲骰" }));
  fireEvent.click(screen.getByRole("button", { name: /移動到題目・基礎，格位 1，/ }));
  const dialog = await screen.findByRole("dialog");
  const text = within(dialog).getByRole("heading", { level: 2 }).textContent ?? "";
  const question = questions.questions.find((q) => q.text === text)!;
  fireEvent.change(within(dialog).getByLabelText("你的答案"), { target: { value: question.answers[0] } });
  fireEvent.click(within(dialog).getByRole("button", { name: "送出答案" }));
  first.unmount();

  render(<Game />);
  expect(await screen.findByText(/答對 1・答錯 0/)).toBeTruthy();
});

test("卡片面板：抽卡後可關閉並繼續", async () => {
  render(<Game />);
  fireEvent.click(await screen.findByRole("button", { name: "擲骰" }));
  fireEvent.click(screen.getByRole("button", { name: /移動到機會，格位 5/ }));
  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByRole("button", { name: "知道了" })).toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: "知道了" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("事件格：算力補給直接 +2 並換手", async () => {
  render(<Game />);
  fireEvent.click(await screen.findByRole("button", { name: "擲骰" }));
  fireEvent.click(screen.getByRole("button", { name: /移動到算力補給，格位 2/ }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByText(/玩家 \d（目前回合）/)).toBeTruthy();
  expect(document.body.textContent).toContain("5 GPU");
});

test("破產結算：結束排名面板出現", async () => {
  const base = createGame({ players: ["A", "B"], config, board, cards, seed: 42 });
  const bankruptPlayers = base.players.map((player: Player) => ({ ...player, gpu: 1 }));
  const bankrupt: GameState = {
    ...base,
    phase: PHASE.QUIZ,
    pending: { kind: "quiz", question: questions.questions[0] },
    players: bankruptPlayers,
    bank: config.gpuTotal - bankruptPlayers.reduce((sum: number, player: Player) => sum + player.gpu, 0),
  };
  storage.save(bankrupt);
  storage.saveUndo([snapshotOf(bankrupt)]);
  render(<Game />);
  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByRole("heading", { level: 2 }).textContent).toBe(questions.questions[0].text);
  fireEvent.change(within(dialog).getByLabelText("你的答案"), { target: { value: "隨便答" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "送出答案" }));
  const over = await screen.findByRole("dialog");
  expect(within(over).getByRole("heading", { level: 2 }).textContent).toBe("遊戲結束");
  expect(within(over).getByText(/錯題回顧/)).toBeTruthy();

  // 破產後可撤回最後一步：回到答題前，結束面板關閉。
  fireEvent.click(screen.getByRole("button", { name: "跳過特效" }));
  fireEvent.click(screen.getByRole("button", { name: "撤回" }));
  const back = await screen.findByRole("dialog");
  expect(within(back).getByRole("heading", { level: 2 }).textContent).toBe(questions.questions[0].text);
  expect(screen.queryByRole("heading", { name: "遊戲結束" })).toBeNull();
});

test("特效有圖示＋文字且可跳過，不阻塞結算", async () => {
  render(<Game />);
  fireEvent.click(await screen.findByRole("button", { name: "擲骰" }));
  fireEvent.click(screen.getByRole("button", { name: /移動到題目・基礎，格位 1，/ }));
  const dialog = await screen.findByRole("dialog");
  const text = within(dialog).getByRole("heading", { level: 2 }).textContent ?? "";
  const question = questions.questions.find((q) => q.text === text)!;
  fireEvent.change(within(dialog).getByLabelText("你的答案"), { target: { value: question.answers[0] } });
  fireEvent.click(within(dialog).getByRole("button", { name: "送出答案" }));

  const skip = await screen.findByRole("button", { name: "跳過特效" });
  expect(screen.getByText("✓ 答對")).toBeTruthy();
  fireEvent.click(skip);
  expect(screen.queryByRole("button", { name: "跳過特效" })).toBeNull();
  expect(screen.getByText(/（目前回合）/)).toBeTruthy();
});

test("玩家一律以編號稱呼，畫面無職業名稱", async () => {
  render(<Game />);
  expect(await screen.findByText("玩家 1（目前回合）")).toBeTruthy();
  expect(screen.getByText("玩家 2")).toBeTruthy();
  expect(document.body.textContent).not.toMatch(/工程師|設計師|記者|學生/);
});

test("玩家代表物的標記不使用退場的 token 命名", async () => {
  const { container } = render(<Game />);
  await screen.findByText("玩家 1（目前回合）");
  expect(container.querySelector(".tokens")).toBeNull();
  expect(container.innerHTML).not.toMatch(/token-/);
  const board = container.querySelector(".board");
  expect(board?.querySelector(".pieces .piece-dot")).not.toBeNull();
});

test("玩家卡與銀行以晶片形狀呈現 GPU，數字仍可讀", async () => {
  const { container } = render(<Game />);
  await screen.findByText("玩家 1（目前回合）");
  const chips = container.querySelectorAll(".pgpu .gpu-chip");
  expect(chips.length).toBe(config.playersMin + 1);
  expect(screen.getAllByText(/^3 GPU$/).length).toBe(config.playersMin + 1);
  expect(screen.getByText(/銀行 21／30 GPU/)).toBeTruthy();
});

test("撤回：開局禁用並顯示原因，擲骰後可撤回且重新整理後仍在", async () => {
  const first = render(<Game />);
  const undo = await screen.findByRole("button", { name: "撤回" });
  expect(undo).toHaveProperty("disabled", true);
  expect(screen.getByText(/本回合沒有可撤回的步驟/)).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: "擲骰" }));
  fireEvent.click(screen.getByRole("button", { name: "跳過動畫" }));
  expect(screen.getByRole("button", { name: "撤回" })).toHaveProperty("disabled", false);
  expect(localStorage.getItem("monopoly-ai-undo-v2")).toBeTruthy();

  first.unmount();
  render(<Game />);
  const restored = await screen.findByRole("button", { name: "撤回" });
  expect(restored).toHaveProperty("disabled", false);
  fireEvent.click(restored);
  // 投骰與自動走格是兩步：先回到移動前，再回到擲骰前。
  expect(screen.getByRole("button", { name: "擲骰" })).toHaveProperty("disabled", true);
  fireEvent.click(screen.getByRole("button", { name: "撤回" }));
  expect(screen.getByRole("button", { name: "擲骰" })).toHaveProperty("disabled", false);
  expect(screen.getByRole("button", { name: "撤回" })).toHaveProperty("disabled", true);
});

test("結算後可撤回答題；下一位擲骰後封印上一回合", async () => {
  render(<Game />);
  fireEvent.click(await screen.findByRole("button", { name: "擲骰" }));
  fireEvent.click(screen.getByRole("button", { name: /移動到題目・基礎，格位 1，/ }));
  const question = await answerCurrentQuiz();

  // 特效播放中不可撤回，跳過後才可撤回。
  expect(screen.getByRole("button", { name: "撤回" })).toHaveProperty("disabled", true);
  expect(screen.getByText(/動畫或特效播放中/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "跳過特效" }));
  expect(screen.getByRole("button", { name: "撤回" })).toHaveProperty("disabled", false);

  fireEvent.click(screen.getByRole("button", { name: "撤回" }));
  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByRole("heading", { level: 2 }).textContent).toBe(question!.text);

  // 再次結算完成玩家 1 回合，換手到玩家 2。
  await answerCurrentQuiz();
  fireEvent.click(screen.getByRole("button", { name: "跳過特效" }));

  // 玩家 2 擲骰後動畫播放中：撤回先暫停，避免動畫與回溯互相打架。
  fireEvent.click(screen.getByRole("button", { name: "擲骰" }));
  expect(screen.getByRole("button", { name: "撤回" })).toHaveProperty("disabled", true);
  expect(screen.getByText(/動畫或特效播放中/)).toBeTruthy();
  expect(screen.getByRole("button", { name: "跳過動畫" })).toBeTruthy();
  expect(screen.getAllByText(/玩家 2/).length).toBeGreaterThan(0);
});

test("主存檔損壞時一併丟棄撤回記錄，不會還原到上一局", async () => {
  const stale = attachBoard(createGame({ players: ["A", "B"], config, board, cards, seed: 7 }), board);
  storage.saveUndo([snapshotOf(stale)]);
  storage.save(stale);
  // 主存檔 schema 不符（模擬舊版或半損存檔）：撤回堆疊不得單獨存活。
  localStorage.setItem("monopoly-ai-save-v2", JSON.stringify({ players: [] }));

  render(<Game />);
  await screen.findByText("玩家 1（目前回合）");
  expect(screen.getByRole("button", { name: "撤回" })).toHaveProperty("disabled", true);
  expect(localStorage.getItem("monopoly-ai-undo-v2")).toBeNull();
});
