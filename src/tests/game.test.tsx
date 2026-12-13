// @vitest-environment jsdom
// Vitest + Testing Library：完整回合操作流程（工單 03）
import { beforeEach, expect, test } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import Game from "../components/Game";
import { board, cards, config, questions } from "../lib/data";
import { PHASE, createGame } from "../lib/core";
import * as storage from "../lib/storage";
import type { Player } from "../lib/types";

beforeEach(() => {
  localStorage.clear();
  cleanup();
});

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

test("手動確認與啟動辨識在無攝影機時給予可理解指引", async () => {
  render(<Game />);
  fireEvent.click(await screen.findByRole("button", { name: "擲骰" }));
  fireEvent.click(screen.getByRole("button", { name: "以目前辨識到的代表物位置確認移動" }));
  expect(screen.getAllByText(/請直接點棋盤格位或用方向鍵選格/).length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole("button", { name: "啟動辨識" }));
  await waitFor(() => {
    expect(screen.getAllByText(/不支援攝影機|無法取得攝影機權限/).length).toBeGreaterThan(0);
  });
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
  const bankrupt = {
    ...base,
    phase: PHASE.QUIZ,
    pending: { kind: "quiz", question: questions.questions[0] },
    players: bankruptPlayers,
    bank: config.gpuTotal - bankruptPlayers.reduce((sum: number, player: Player) => sum + player.gpu, 0),
  };
  storage.save(bankrupt);
  render(<Game />);
  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByRole("heading", { level: 2 }).textContent).toBe(questions.questions[0].text);
  fireEvent.change(within(dialog).getByLabelText("你的答案"), { target: { value: "隨便答" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "送出答案" }));
  const over = await screen.findByRole("dialog");
  expect(within(over).getByRole("heading", { level: 2 }).textContent).toBe("遊戲結束");
  expect(within(over).getByText(/錯題回顧/)).toBeTruthy();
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
