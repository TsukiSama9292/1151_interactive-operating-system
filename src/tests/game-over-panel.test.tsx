// @vitest-environment jsdom
// Vitest + Testing Library：遊戲結束面板的錯題回顧與主題表現派生（直接看答案不入統計）。
import { describe, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import GameOverPanel from "../components/GameOverPanel";
import type { GameState, Question } from "../lib/types";

function choiceQuestion(
  id: string,
  text: string,
  correctOptionId: string,
  explanation: string,
): Question {
  return {
    id,
    kind: "choice",
    level: 1,
    topic: "ai-basics",
    text,
    options: [
      { id: "A", label: "訓練" },
      { id: "B", label: "生成式 AI" },
      { id: "C", label: "分類" },
      { id: "D", label: "不知道" },
    ],
    correctOptionId,
    hint: "測試提示",
    explanation,
    videoId: "v01",
  };
}

const QUESTIONS: Question[] = [
  choiceQuestion("q-right", "答對的題目文字", "A", "解一"),
  choiceQuestion("q-wrong", "答錯的題目文字", "B", "解二"),
  choiceQuestion("q-revealed", "直接看答案的題目文字", "C", "解三"),
];

function stateWithAttempts(): GameState {
  return {
    phase: "GAME_OVER",
    players: [{
      id: "p1",
      name: "玩家 1",
      gpu: 5,
      position: 0,
      skipTurns: 0,
      stats: {
        correct: 1,
        wrong: 1,
        topics: { "ai-basics": 1 },
        wrongIds: ["q-wrong"],
        attempts: [
          { questionId: "q-right", given: "A", optionId: "A", correct: true },
          { questionId: "q-wrong", given: "D", optionId: "D", correct: false },
          { questionId: "q-revealed", given: "", correct: false, revealed: true },
        ],
        wagers: { double: 1, correct: 1, wrong: 0 },
      },
    }],
    bank: 25,
    winnerIds: ["p1"],
  } as unknown as GameState;
}

describe("遊戲結束面板：說明結束原因", () => {
  test("玩家破產與銀行沒有 GPU 顯示不同原因", () => {
    const bankEmpty = stateWithAttempts();
    bankEmpty.bank = 0;
    const { unmount } = render(<GameOverPanel state={bankEmpty} questions={QUESTIONS} onClose={() => {}} />);
    expect(screen.getByText("銀行沒有 GPU 可以發放了，立即結算。")).toBeTruthy();
    unmount();

    const bankrupt = stateWithAttempts();
    bankrupt.players[0].gpu = 0;
    render(<GameOverPanel state={bankrupt} questions={QUESTIONS} onClose={() => {}} />);
    expect(screen.getByText("玩家 1 破產了，立即結算。")).toBeTruthy();
  });
});

describe("遊戲結束面板：直接看答案不計入錯題與主題分母", () => {
  test("錯題回顧只列真正答錯者；主題表現分母排除 revealed", () => {
    render(<GameOverPanel state={stateWithAttempts()} questions={QUESTIONS} onClose={() => {}} />);
    expect(screen.getByText(/答錯的題目文字/)).toBeTruthy();
    expect(screen.queryByText(/直接看答案的題目文字/)).toBeNull();
    expect(screen.getByText(/ai-basics 1\/2/)).toBeTruthy();
    expect(screen.queryByText(/ai-basics 1\/3/)).toBeNull();
    // 加碼統計在遊戲結束面板可見。
    expect(screen.getByText(/加碼 1 次・加碼答對 1 次・加碼答錯 0 次/)).toBeTruthy();
  });

  test("選擇題錯題回顧顯示你選了什麼、正解與解析", () => {
    const choice = {
      id: "q-choice",
      kind: "choice",
      topic: "privacy",
      text: "選擇題題目文字",
      options: [
        { id: "A", label: "先同意再說" },
        { id: "B", label: "拒絕並找替代方案" },
      ],
      correctOptionId: "B",
      explanation: "權限應與功能相符。",
    } as unknown as Question;
    const s = stateWithAttempts();
    s.players[0].stats.attempts.push({
      questionId: "q-choice",
      given: "A",
      optionId: "A",
      correct: false,
    });
    render(<GameOverPanel state={s} questions={[...QUESTIONS, choice]} onClose={() => {}} />);
    expect(screen.getByText(/你的答案：A．先同意再說/)).toBeTruthy();
    expect(screen.getByText(/正解：B．拒絕並找替代方案/)).toBeTruthy();
    expect(screen.getByText(/解析：權限應與功能相符。/)).toBeTruthy();
  });

  test("已退場的危機紀錄不再顯示（舊 log 文字也不渲染危機區塊）", () => {
    const s = stateWithAttempts();
    s.log = ["合作危機「深偽假新聞」失敗（A．先轉發）：風險降為 3"];
    render(<GameOverPanel state={s} questions={QUESTIONS} onClose={() => {}} />);
    expect(screen.queryByText("合作危機紀錄")).toBeNull();
    expect(screen.queryByText(/觸發 1 次・成功 0 次/)).toBeNull();
  });
});
