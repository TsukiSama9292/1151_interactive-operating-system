"use client";

import { useEffect, useRef, useState } from "react";
import type { QuizPending } from "../lib/types";
import { isCorrectAnswer, levelLabel, topicLabel } from "../lib/ui";
import { useDialogFocus } from "./useDialogFocus";

interface QuizPanelProps {
  pending: NonNullable<QuizPending>;
  hintUsed: boolean;
  reward: number;
  onAnswer: (correct: boolean) => void;
  onHint: () => void;
}

export default function QuizPanel({ pending, hintUsed, reward, onAnswer, onHint }: QuizPanelProps) {
  const { question, bonus, fromCard, hint } = pending;
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState("");
  const [retried, setRetried] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const dialog = useDialogFocus(false);

  useEffect(() => {
    input.current?.focus();
  }, []);

  const meta =
    `${levelLabel(question.level)}・${topicLabel(question.topic)}` +
    (bonus ? `・卡片加成 +${bonus.bonus}／−${bonus.penalty}` : "") +
    (fromCard ? `（來自「${fromCard}」）` : "");

  function submit() {
    if (!answer.trim()) return;
    if (isCorrectAnswer(question, answer)) {
      onAnswer(true);
      return;
    }
    if (retried) {
      setFeedback(`❌ 答錯，${question.explanation}`);
      onAnswer(false);
      return;
    }
    // 首次答錯不羞辱：中性色＋圖示＋文字，解析直接顯示。
    setFeedback(`⚠️ 還不對，可以再試一次 — ${question.explanation}`);
    setRetried(true);
  }

  function reveal() {
    setFeedback(
      `💡 參考答案：${question.answers[0]} — 請其他玩家共同判定後，按「就這樣送出」選擇答對或答錯`
    );
    setRevealed(true);
  }

  return (
    <div className="modal">
      <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="quiz-text" aria-describedby="quiz-feedback" ref={dialog}>
        <p className="quiz-meta" id="quiz-topic">{meta}・答對 +{reward} GPU</p>
        <h2 id="quiz-text">{question.text}</h2>
        {(hint || revealed) && <p className="quiz-hint">{hint ?? question.explanation}</p>}
        <label className="field">
          <span>你的答案</span>
          <input
            ref={input}
            type="text"
            value={answer}
            autoComplete="off"
            aria-describedby="quiz-feedback"
            onChange={(event) => setAnswer(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") submit();
            }}
          />
        </label>
        <p className="quiz-feedback" id="quiz-feedback" role="status" aria-live="polite">{feedback}</p>
        <div className="modal-actions">
          <button className="btn ghost" type="button" onClick={onHint} disabled={hintUsed}>提示（獎勵減半）</button>
          <button className="btn primary" type="button" onClick={submit}>{retried ? "就這樣送出" : "送出答案"}</button>
          <button className="btn" type="button" onClick={reveal}>顯示答案（共同判定）</button>
        </div>
      </div>
    </div>
  );
}
