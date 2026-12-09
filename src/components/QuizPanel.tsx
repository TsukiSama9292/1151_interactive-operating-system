"use client";

import { useEffect, useRef } from "react";
import type { QuizPending } from "../lib/types";
import { isCorrectAnswer, levelLabel, topicLabel } from "../lib/ui";
import { useDialogFocus } from "./useDialogFocus";

interface QuizPanelProps {
  pending: NonNullable<QuizPending>;
  reward: number;
  wrongPenalty: number;
  onAnswer: (correct: boolean, given: string, revealed: boolean) => void;
}

export default function QuizPanel({ pending, reward, wrongPenalty, onAnswer }: QuizPanelProps) {
  const { question } = pending;
  const input = useRef<HTMLInputElement>(null);
  const dialog = useDialogFocus(false);

  useEffect(() => {
    input.current?.focus();
  }, []);

  const meta = `${levelLabel(question.level)}・${topicLabel(question.topic)}`;

  // 送出即結算：答對全額、答錯扣 wrongPenalty（core 記錄 attempts），不提供看解析後改答。
  function submit(revealed = false) {
    const value = input.current?.value.trim() ?? "";
    if (!value) return;
    const correct = !revealed && isCorrectAnswer(question, value);
    onAnswer(correct, value, revealed);
  }

  return (
    <div className="modal">
      <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="quiz-text" ref={dialog}>
        <p className="quiz-meta" id="quiz-topic">{meta}・答對 +{reward} GPU・答錯 −{wrongPenalty} GPU</p>
        <h2 id="quiz-text">{question.text}</h2>
        <label className="field">
          <span>你的答案</span>
          <input
            ref={input}
            type="text"
            autoComplete="off"
            aria-describedby="quiz-feedback"
            onKeyDown={(event) => {
              if (event.key === "Enter") submit(false);
            }}
          />
        </label>
        <p className="quiz-feedback" id="quiz-feedback" role="status" aria-live="polite">
          送出後立即結算：答對 +{reward} GPU，答錯 −{wrongPenalty} GPU 並顯示解析。
        </p>
        <div className="modal-actions">
          <button className="btn primary" type="button" onClick={() => submit(false)}>送出答案</button>
          <button className="btn" type="button" onClick={() => submit(true)}>直接看答案（共同判定，答對不給分）</button>
        </div>
      </div>
    </div>
  );
}
