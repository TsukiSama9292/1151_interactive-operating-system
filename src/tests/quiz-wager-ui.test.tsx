// @vitest-environment jsdom
// Vitest + Testing Library：答題加碼的 UI、預設值、鍵盤語意與回傳參數（工單 06）。
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import QuizPanel from "../components/QuizPanel";
import type { Question } from "../lib/types";

afterEach(cleanup);

const fill: Question = {
  id: "q-wager-fill",
  kind: "fill",
  level: 2,
  topic: "ai-basics",
  text: "用大量資料教導模型找出規律的過程，稱為____。",
  answers: ["訓練"],
  explanation: "訓練是用資料調整模型參數的過程。",
  sdg: "4",
};

const choice: Question = {
  id: "q-wager-choice",
  kind: "choice",
  level: 2,
  topic: "privacy",
  text: "免費 App 要求通訊錄權限才給用，你會怎麼做？",
  options: [
    { id: "A", label: "先同意再說" },
    { id: "B", label: "拒絕並找替代方案" },
  ],
  correctOptionId: "B",
  explanation: "權限應與功能相符。",
  sdg: "10",
};

function renderPanel(question: Question = fill, onAnswer = vi.fn()) {
  const view = render(
    <QuizPanel
      pending={{ kind: "quiz", question }}
      reward={2}
      wrongPenalty={1}
      wagerMultiplier={2}
      onAnswer={onAnswer}
    />
  );
  return { ...view, dialog: screen.getByRole("dialog"), onAnswer };
}

test("預設穩健：標示一般獎勵與罰則，加碼選項標示加倍", () => {
  const { dialog } = renderPanel();
  const steady = within(dialog).getByRole("radio", { name: /穩健作答/ });
  const double = within(dialog).getByRole("radio", { name: /算力加碼/ });
  expect(steady).toBeChecked();
  expect(double).not.toBeChecked();
  expect(within(dialog).getByText(/答對 \+2 GPU・答錯 −1 GPU/)).toBeTruthy();
  expect(within(dialog).getByText(/答對 \+4 GPU・答錯 −2 GPU/)).toBeTruthy();
  // 原生 radio 群組：鍵盤可切換，狀態不只靠顏色。
  expect(steady.tagName).toBe("INPUT");
  expect(steady).toHaveAttribute("type", "radio");
  expect(steady).toHaveAttribute("name", double.getAttribute("name"));
});

test("加碼答對：結果顯示 ×2 獎勵，按繼續才以 wager=true 結算", () => {
  const { dialog, onAnswer } = renderPanel();
  const double = within(dialog).getByRole("radio", { name: /算力加碼/ });
  fireEvent.click(double);
  expect(double).toBeChecked();

  fireEvent.change(within(dialog).getByLabelText("你的答案"), { target: { value: "訓練" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "送出答案" }));

  expect(within(dialog).getByText(/加碼答對 \+4 GPU/)).toBeTruthy();
  expect(onAnswer).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole("button", { name: "繼續" }));
  expect(onAnswer).toHaveBeenCalledWith({ correct: true, given: "訓練", revealed: false, wager: true });
});

test("加碼答錯：結果顯示 ×2 罰則，回傳 wager=true", () => {
  const { dialog, onAnswer } = renderPanel();
  fireEvent.click(within(dialog).getByRole("radio", { name: /算力加碼/ }));
  fireEvent.change(within(dialog).getByLabelText("你的答案"), { target: { value: "亂答" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "送出答案" }));

  expect(within(dialog).getByText(/加碼答錯 −2 GPU/)).toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: "繼續" }));
  expect(onAnswer).toHaveBeenCalledWith({ correct: false, given: "亂答", revealed: false, wager: true });
});

test("直接看答案不觸發加碼：即使先選了加碼，回傳 wager=false", () => {
  const { dialog, onAnswer } = renderPanel();
  fireEvent.click(within(dialog).getByRole("radio", { name: /算力加碼/ }));
  fireEvent.click(within(dialog).getByRole("button", { name: "直接看答案" }));

  expect(within(dialog).getByText(/一起看答案（不計分）/)).toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: "繼續" }));
  expect(onAnswer).toHaveBeenCalledWith({ correct: false, given: "", revealed: true, wager: false });
});

test("選擇題也能加碼：選項與加碼狀態一起回傳", () => {
  const { dialog, onAnswer } = renderPanel(choice);
  fireEvent.click(within(dialog).getByRole("radio", { name: /算力加碼/ }));
  // 選擇題的提示列同樣是 aria-live，切換加碼時會朗讀新的獎勵與罰則。
  expect(within(dialog).getByText(/目前是算力加碼：答對 \+4 GPU，答錯 −2 GPU/)).toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: /^B．/ }));
  fireEvent.click(within(dialog).getByRole("button", { name: "送出答案" }));

  expect(within(dialog).getByText(/加碼答對 \+4 GPU/)).toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: "繼續" }));
  expect(onAnswer).toHaveBeenCalledWith({ correct: true, given: "B", revealed: false, wager: true });
});

test("重新掛載（重新整理）後回到穩健預設，不保留上次加碼", () => {
  const first = renderPanel();
  fireEvent.click(within(first.dialog).getByRole("radio", { name: /算力加碼/ }));
  expect(within(first.dialog).getByRole("radio", { name: /算力加碼/ })).toBeChecked();
  first.unmount();

  const second = renderPanel();
  expect(within(second.dialog).getByRole("radio", { name: /穩健作答/ })).toBeChecked();
  expect(within(second.dialog).getByRole("radio", { name: /算力加碼/ })).not.toBeChecked();
});
