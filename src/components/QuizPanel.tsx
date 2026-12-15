"use client";

import { useEffect, useRef, useState } from "react";
import type { QuizPending } from "../lib/types";
import { isCorrectAnswer, levelLabel, topicLabel } from "../lib/ui";
import { useDialogFocus } from "./useDialogFocus";

interface QuizPanelProps {
  pending: NonNullable<QuizPending>;
  reward: number;
  wrongPenalty: number;
  onAnswer: (correct: boolean, given: string, revealed: boolean) => void;
}

interface QuizResult {
  correct: boolean;
  given: string;
  revealed: boolean;
}

export default function QuizPanel({ pending, reward, wrongPenalty, onAnswer }: QuizPanelProps) {
  const { question } = pending;
  const input = useRef<HTMLInputElement>(null);
  const continueRef = useRef<HTMLButtonElement>(null);
  const dialog = useDialogFocus(false);
  const [result, setResult] = useState<QuizResult | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    input.current?.focus();
  }, []);

  // 公布結果後把焦點移到「繼續」，鍵盤使用者不必再找下一個動作。
  useEffect(() => {
    if (result) continueRef.current?.focus();
  }, [result]);

  const meta = `${levelLabel(question.level)}・${topicLabel(question.topic)}`;

  // 兩段式回饋：先在同一面板公布結果與解析，按「繼續」才交給核心結算。
  function submitAnswer() {
    const value = input.current?.value.trim() ?? "";
    if (!value) {
      setError("請先輸入答案；如果想看正解，按「直接看答案」。");
      input.current?.focus();
      return;
    }
    setError("");
    setResult({ correct: isCorrectAnswer(question, value), given: value, revealed: false });
  }

  // 共同判定：答案欄空白也能看正解與解析，不給分、不扣分。
  function revealAnswer() {
    setError("");
    setResult({ correct: false, given: "", revealed: true });
  }

  function continueTurn() {
    if (!result) return;
    onAnswer(result.correct, result.given, result.revealed);
  }

  const headline = result
    ? result.correct
      ? `✅ 答對了 +${reward} GPU`
      : result.revealed
        ? "📖 一起看答案（不計分）"
        : `❌ 答錯了 −${wrongPenalty} GPU`
    : "";

  return (
    <div className="modal">
      <div className="modal-card quiz-card" role="dialog" aria-modal="true" aria-labelledby="quiz-text" ref={dialog}>
        <p className="quiz-meta" id="quiz-topic">
          <span className="quiz-level">{levelLabel(question.level)}</span>
          <span>{topicLabel(question.topic)}</span>
          <span className="quiz-reward">答對 +{reward} GPU</span>
          <span className="quiz-penalty">答錯 −{wrongPenalty} GPU</span>
        </p>
        <h2 id="quiz-text">{question.text}</h2>

        {!result ? (
          <>
            <label className="field">
              <span>你的答案</span>
              <input
                ref={input}
                type="text"
                autoComplete="off"
                aria-describedby="quiz-feedback"
                aria-invalid={error ? "true" : undefined}
                onChange={() => error && setError("")}
                onKeyDown={(event) => {
                  if (event.key === "Enter") submitAnswer();
                }}
              />
            </label>
            <p className="quiz-feedback neutral" id="quiz-feedback" role="status" aria-live="polite">
              {error || `送出後先顯示結果與解析，按「繼續」才結算：答對 +${reward} GPU，答錯 −${wrongPenalty} GPU。`}
            </p>
            <div className="modal-actions">
              <button className="btn primary" type="button" onClick={submitAnswer}>送出答案</button>
              <button className="btn" type="button" onClick={revealAnswer}>直接看答案</button>
            </div>
          </>
        ) : (
          <>
            <div
              className={`quiz-result ${result.correct ? "correct" : result.revealed ? "revealed" : "wrong"}`}
              role="status"
              aria-live="polite"
            >
              <p className="quiz-result-headline">{headline}</p>
              <p className="quiz-answer">正解：{question.answers.join("、")}</p>
              <p className="quiz-explanation">解析：{question.explanation}</p>
              {result.revealed && (
                <p className="quiz-note">這一題由大家一起判定，不列入答對或答錯。</p>
              )}
            </div>
            <div className="modal-actions">
              <button ref={continueRef} className="btn primary" type="button" onClick={continueTurn}>
                繼續
              </button>
            </div>
          </>
        )}
        <p className="sr-only" aria-live="polite">{meta}</p>
      </div>
    </div>
  );
}
