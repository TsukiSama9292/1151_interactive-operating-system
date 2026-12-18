// @vitest-environment jsdom
// Vitest + Testing Library：情境選擇題的判定、作答與無障礙回饋（工單 05）。
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import QuizPanel from "../components/QuizPanel";
import { correctAnswerText, isCorrectAnswer, optionLabel } from "../lib/ui";
import type { Question } from "../lib/types";

afterEach(cleanup);

const choice: Question = {
  id: "q-choice-demo",
  kind: "choice",
  level: 2,
  topic: "privacy",
  text: "免費修圖 App 要求存取整本相簿與通訊錄，才肯讓你用濾鏡。你會怎麼做？",
  options: [
    { id: "A", label: "先同意，反正之後再刪" },
    { id: "B", label: "拒絕權限，找只要求必要權限的替代方案" },
    { id: "C", label: "分享給朋友，大家一起用" },
  ],
  correctOptionId: "B",
  hint: "想一想：修圖真正需要用到哪些資料？",
  explanation: "修圖不需要通訊錄；權限應與功能相符，過度索取就是風險訊號。",
  sdg: "10",
  videoId: "v05",
};

function renderPanel(onAnswer = vi.fn()) {
  render(
    <QuizPanel
      pending={{ kind: "quiz", question: choice }}
      reward={2}
      wrongPenalty={1}
      wagerMultiplier={2}
      onAnswer={onAnswer}
    />
  );
  return { dialog: screen.getByRole("dialog"), onAnswer };
}

test("選擇題判定集中在純函式：選項 id 不分大小寫，正解文字取自選項", () => {
  expect(isCorrectAnswer(choice, "B")).toBe(true);
  expect(isCorrectAnswer(choice, "b")).toBe(true);
  expect(isCorrectAnswer(choice, "A")).toBe(false);
  expect(isCorrectAnswer(choice, "")).toBe(false);
  expect(optionLabel(choice, "A")).toBe("先同意，反正之後再刪");
  expect(correctAnswerText(choice)).toBe("B．拒絕權限，找只要求必要權限的替代方案");
});

test("選擇題面板：顯示選項，選取後才可送出，結果按繼續才結算", () => {
  const { dialog, onAnswer } = renderPanel();
  expect(within(dialog).queryByLabelText("你的答案")).toBeNull();
  expect(within(dialog).getByRole("group", { name: "選一個最合適的答案" })).toBeTruthy();
  expect(within(dialog).getAllByRole("button", { name: /^[ABC]．/ })).toHaveLength(3);

  fireEvent.click(within(dialog).getByRole("button", { name: "送出答案" }));
  expect(within(dialog).getByText(/請先選一個選項/)).toBeTruthy();
  expect(onAnswer).not.toHaveBeenCalled();

  const optionB = within(dialog).getByRole("button", { name: /^B．/ });
  fireEvent.click(optionB);
  expect(optionB).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(within(dialog).getByRole("button", { name: "送出答案" }));

  expect(within(dialog).getByText(/答對了/)).toBeTruthy();
  expect(within(dialog).getByText(/你的答案：B．拒絕權限/)).toBeTruthy();
  expect(within(dialog).getByText(/正解：B．拒絕權限/)).toBeTruthy();
  expect(within(dialog).getByText(new RegExp(choice.explanation.slice(0, 10)))).toBeTruthy();
  expect(onAnswer).not.toHaveBeenCalled();

  fireEvent.click(within(dialog).getByRole("button", { name: "繼續" }));
  expect(onAnswer).toHaveBeenCalledWith({ correct: true, given: "B", revealed: false, wager: false });
});

test("選擇題答錯：圖示＋文字＋你的選擇＋正解＋解析，送出後回傳實際選項 id", () => {
  const { dialog, onAnswer } = renderPanel();
  fireEvent.click(within(dialog).getByRole("button", { name: /^A．/ }));
  fireEvent.click(within(dialog).getByRole("button", { name: "送出答案" }));

  expect(within(dialog).getByText(/答錯了/)).toBeTruthy();
  expect(within(dialog).getByText(/你的答案：A．先同意/)).toBeTruthy();
  expect(within(dialog).getByText(/正解：B．拒絕權限/)).toBeTruthy();
  expect(within(dialog).getByText(new RegExp(choice.explanation.slice(0, 10)))).toBeTruthy();

  fireEvent.click(within(dialog).getByRole("button", { name: "繼續" }));
  expect(onAnswer).toHaveBeenCalledWith({ correct: false, given: "A", revealed: false, wager: false });
});

test("選擇題以 aria-live 朗讀題幹與所有選項，初始焦點在第一個選項", () => {
  const { dialog } = renderPanel();
  const announcer = dialog.querySelector(".quiz-announcer");
  expect(announcer?.getAttribute("role")).toBe("status");
  expect(announcer?.getAttribute("aria-live")).toBe("polite");
  expect(announcer?.textContent).toContain(choice.text);
  for (const option of choice.options!) {
    expect(announcer?.textContent).toContain(`${option.id}．${option.label}`);
  }

  // 選項是原生按鈕：Tab 可達，Enter／Space 由瀏覽器觸發 click。
  const optionA = within(dialog).getByRole("button", { name: /^A．/ });
  const optionB = within(dialog).getByRole("button", { name: /^B．/ });
  const optionC = within(dialog).getByRole("button", { name: /^C．/ });
  for (const option of [optionA, optionB, optionC]) {
    expect(option.tagName).toBe("BUTTON");
    expect(option).toHaveAttribute("type", "button");
    expect(option.tabIndex).toBe(0);
  }
  expect(document.activeElement).toBe(optionA);

  // 公布結果後焦點移到「繼續」，鍵盤使用者不必再找下一步。
  fireEvent.click(optionB);
  fireEvent.click(within(dialog).getByRole("button", { name: "送出答案" }));
  expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "繼續" }));
});
