"use client";

import { useEffect, useRef, useState } from "react";
import type { QuizAnswer, QuizPending } from "../lib/types";
import {
  correctAnswerText, isCorrectAnswer, levelLabel, optionLabel, topicLabel,
} from "../lib/ui";
import { useDialogFocus } from "./useDialogFocus";

interface QuizPanelProps {
  pending: NonNullable<QuizPending>;
  reward: number;
  wrongPenalty: number;
  wagerMultiplier: number;
  onAnswer: (answer: QuizAnswer) => void;
}

export default function QuizPanel({
  pending, reward, wrongPenalty, wagerMultiplier, onAnswer,
}: QuizPanelProps) {
  const { question } = pending;
  const isChoice = question.kind === "choice";
  const input = useRef<HTMLInputElement>(null);
  const firstOption = useRef<HTMLButtonElement>(null);
  const continueRef = useRef<HTMLButtonElement>(null);
  const dialog = useDialogFocus(false);
  const [result, setResult] = useState<QuizAnswer | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [wager, setWager] = useState(false);
  const [error, setError] = useState("");

  // 填空題聚焦答案欄；選擇題聚焦第一個選項，鍵盤使用者可直接用 Tab／Enter 作答。
  useEffect(() => {
    if (isChoice) firstOption.current?.focus();
    else input.current?.focus();
  }, [isChoice]);

  // 公布結果後把焦點移到「繼續」，鍵盤使用者不必再找下一個動作。
  useEffect(() => {
    if (result) continueRef.current?.focus();
  }, [result]);

  const meta = `${levelLabel(question.level)}・${topicLabel(question.topic)}`;
  const selected = question.options?.find((option) => option.id === selectedId);

  // 兩段式回饋：先在同一面板公布結果與解析，按「繼續」才交給核心結算。
  function submitAnswer() {
    if (isChoice) {
      if (!selectedId) {
        setError("請先選一個選項；如果想看正解，按「直接看答案」。");
        firstOption.current?.focus();
        return;
      }
      setError("");
      setResult({ correct: isCorrectAnswer(question, selectedId), given: selectedId, revealed: false, wager });
      return;
    }
    const value = input.current?.value.trim() ?? "";
    if (!value) {
      setError("請先輸入答案；如果想看正解，按「直接看答案」。");
      input.current?.focus();
      return;
    }
    setError("");
    setResult({ correct: isCorrectAnswer(question, value), given: value, revealed: false, wager });
  }

  // 共同判定：答案欄空白也能看正解與解析，不給分、不扣分。
  function revealAnswer() {
    setError("");
    setResult({ correct: false, given: "", revealed: true, wager: false });
  }

  function continueTurn() {
    if (!result) return;
    onAnswer(result);
  }

  // 尚未送出時跟著目前選擇；送出後跟著實際結算的策略（直接看答案一律不加碼）。
  const activeWager = result ? result.wager : wager;
  const doubleReward = reward * wagerMultiplier;
  const doublePenalty = wrongPenalty * wagerMultiplier;
  const activeReward = activeWager ? doubleReward : reward;
  const activePenalty = activeWager ? doublePenalty : wrongPenalty;
  const strategyNote = activeWager
    ? `目前是算力加碼：答對 +${activeReward} GPU，答錯 −${activePenalty} GPU。`
    : `目前是穩健作答：答對 +${activeReward} GPU，答錯 −${activePenalty} GPU。`;
  const headline = result
    ? result.correct
      ? `✅ ${result.wager ? "加碼答對" : "答對了"} +${activeReward} GPU`
      : result.revealed
        ? "📖 一起看答案（不計分）"
        : `❌ ${result.wager ? "加碼答錯" : "答錯了"} −${activePenalty} GPU`
    : "";

  const givenText = result?.given
    ? isChoice
      ? `${result.given}．${optionLabel(question, result.given)}`
      : result.given
    : "（空白）";

  return (
    <div className="modal">
      <div className="modal-card quiz-card" role="dialog" aria-modal="true" aria-labelledby="quiz-text" ref={dialog}>
        <p className="quiz-meta" id="quiz-topic">
          <span className="quiz-level">{levelLabel(question.level)}</span>
          <span>{topicLabel(question.topic)}</span>
          <span className="quiz-reward">答對 +{activeReward} GPU</span>
          <span className="quiz-penalty">答錯 −{activePenalty} GPU</span>
        </p>
        <h2 id="quiz-text">{question.text}</h2>

        {!result ? (
          <>
            {/* 作答策略：預設穩健；加碼的獎勵與罰則都加倍，選項以文字明示不靠顏色。 */}
            <fieldset className="quiz-strategy">
              <legend>作答策略</legend>
              <label className={`quiz-strategy-option${wager ? "" : " selected"}`}>
                <input
                  type="radio"
                  name="quiz-wager"
                  value="steady"
                  checked={!wager}
                  onChange={() => setWager(false)}
                />
                <span className="quiz-strategy-name">穩健作答</span>
                <span className="quiz-strategy-effect">答對 +{reward} GPU・答錯 −{wrongPenalty} GPU</span>
              </label>
              <label className={`quiz-strategy-option${wager ? " selected" : ""}`}>
                <input
                  type="radio"
                  name="quiz-wager"
                  value="double"
                  checked={wager}
                  onChange={() => setWager(true)}
                />
                <span className="quiz-strategy-name">算力加碼</span>
                <span className="quiz-strategy-effect">
                  獎勵與罰則加倍：答對 +{doubleReward} GPU・答錯 −{doublePenalty} GPU
                </span>
              </label>
            </fieldset>
            {isChoice ? (
              <div className="card-options quiz-options" role="group" aria-label="選一個最合適的答案" aria-describedby="quiz-feedback">
                {question.options?.map((option, index) => (
                  <button
                    key={option.id}
                    ref={index === 0 ? firstOption : undefined}
                    className={`card-option quiz-option${selectedId === option.id ? " selected" : ""}`}
                    type="button"
                    aria-pressed={selectedId === option.id}
                    onClick={() => {
                      setSelectedId(option.id);
                      setError("");
                    }}
                  >
                    <span className="card-option-label">{option.id}．{option.label}</span>
                  </button>
                ))}
              </div>
            ) : (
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
            )}
            <p className={`quiz-feedback ${error ? "wrong" : "neutral"}`} id="quiz-feedback" role="status" aria-live="polite">
              {error || `${isChoice
                ? selected
                  ? `已選 ${selected.id}．${selected.label}。按「送出答案」確認。`
                  : "請選一個最合適的答案，送出後再公布結果。"
                : "送出後先顯示結果與解析，按「繼續」才結算。"}${strategyNote}`}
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
              {!result.revealed && <p className="quiz-answer">你的答案：{givenText}</p>}
              <p className="quiz-answer">正解：{correctAnswerText(question)}</p>
              <p className="quiz-explanation">
                解析：{question.explanation}
                {question.source?.name && (
                  <>
                    {" "}（資料來源：
                    {question.source.url
                      ? <a href={question.source.url} target="_blank" rel="noreferrer">{question.source.name}</a>
                      : question.source.name}
                    ）
                  </>
                )}
              </p>
              {result.revealed && (
                <p className="quiz-note">這一題由大家一起判定，不列入答對或答錯。</p>
              )}
              {result.wager && !result.revealed && (
                <p className="quiz-note">
                  {result.correct
                    ? "獎勵由銀行撥付；銀行 GPU 不足時只撥剩餘。"
                    : "罰則最多扣到 0 GPU；歸零立即破產結束。"}
                </p>
              )}
            </div>
            <div className="modal-actions">
              <button ref={continueRef} className="btn primary" type="button" onClick={continueTurn}>
                繼續
              </button>
            </div>
          </>
        )}
        <p className="sr-only quiz-announcer" role="status" aria-live="polite">
          {meta}。{question.text}
          {isChoice
            ? `。選項：${question.options?.map((option) => `${option.id}．${option.label}`).join("；")}`
            : ""}
        </p>
      </div>
    </div>
  );
}
