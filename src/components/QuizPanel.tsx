"use client";

import { useEffect, useRef, useState } from "react";
import { hintedReward } from "../lib/core";
import type { Question, QuizAnswer, QuizPending, Video } from "../lib/types";
import {
  correctAnswerText, isCorrectAnswer, levelLabel, optionLabel, topicLabel,
} from "../lib/ui";
import { findVideo, videoEmbedUrl } from "../lib/videos";
import { useDialogFocus } from "./useDialogFocus";

interface QuizPanelProps {
  pending: NonNullable<QuizPending>;
  reward: number;
  wrongPenalty: number;
  wagerMultiplier: number;
  onAnswer: (answer: QuizAnswer) => void;
  /** 第一次開啟提示時通知上層寫入 pending.hintUsed（存檔後重新整理仍折半）。 */
  onHintUsed?: () => void;
}

// 教學影片提示：文字提示＋YouTube 嵌入播放器（片段起訖秒數來自 videos.json）。
function QuestionHintPanel({ question, video }: { question: Question; video?: Video }) {
  if (!question.hint && !video) return null;
  return (
    <section className="quiz-video" id="quiz-video-panel" aria-label="教學影片提示">
      {question.hint && (
        <p className="quiz-hint"><strong>提示：</strong>{question.hint}</p>
      )}
      {video && (
        <>
          <div className="quiz-video-frame">
            <iframe
              src={videoEmbedUrl(video)}
              title={`教學影片：${video.title}`}
              loading="lazy"
              allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          </div>
          <p className="quiz-video-meta">
            <a href={video.url} target="_blank" rel="noreferrer">{video.title}</a>
            （{video.timeRange}）
          </p>
        </>
      )}
    </section>
  );
}

export default function QuizPanel({
  pending, reward, wrongPenalty, wagerMultiplier, onAnswer, onHintUsed,
}: QuizPanelProps) {
  const { question } = pending;
  const firstOption = useRef<HTMLButtonElement>(null);
  const continueRef = useRef<HTMLButtonElement>(null);
  const dialog = useDialogFocus(false);
  const [result, setResult] = useState<QuizAnswer | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [wager, setWager] = useState(false);
  const [hintUsed, setHintUsed] = useState(pending.hintUsed === true);
  const [videoOpen, setVideoOpen] = useState(false);
  const [error, setError] = useState("");
  const video = findVideo(question.videoId);
  const canHint = Boolean(question.hint || video);

  // 選擇題聚焦第一個選項，鍵盤使用者可直接用 Tab／Enter 作答。
  useEffect(() => {
    firstOption.current?.focus();
  }, []);

  // 公布結果後把焦點移到「繼續」，鍵盤使用者不必再找下一個動作。
  useEffect(() => {
    if (result) continueRef.current?.focus();
  }, [result]);

  const meta = `${levelLabel(question.level)}・${topicLabel(question.topic)}`;
  const selected = question.options.find((option) => option.id === selectedId);

  // 兩段式回饋：先在同一面板公布結果與解析，按「繼續」才交給核心結算。
  function submitAnswer() {
    if (!selectedId) {
      setError("請先選一個選項；如果想看正解，按「直接看答案」。");
      firstOption.current?.focus();
      return;
    }
    setError("");
    setResult({ correct: isCorrectAnswer(question, selectedId), given: selectedId, revealed: false, wager });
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

  // 開啟影片提示即標記已使用（不因收起或重新整理而恢復原獎勵）。
  function toggleHint() {
    if (!hintUsed) {
      setHintUsed(true);
      onHintUsed?.();
    }
    setVideoOpen((open) => !open);
  }

  // 尚未送出時跟著目前選擇；送出後跟著實際結算的策略（直接看答案一律不加碼）。
  const activeWager = result ? result.wager : wager;
  const fullSteadyReward = reward;
  const fullDoubleReward = reward * wagerMultiplier;
  const steadyRewardShown = hintUsed ? hintedReward(fullSteadyReward) : fullSteadyReward;
  const doubleRewardShown = hintUsed ? hintedReward(fullDoubleReward) : fullDoubleReward;
  const fullActiveReward = activeWager ? fullDoubleReward : fullSteadyReward;
  const activeReward = hintUsed ? hintedReward(fullActiveReward) : fullActiveReward;
  const doublePenalty = wrongPenalty * wagerMultiplier;
  const activePenalty = activeWager ? doublePenalty : wrongPenalty;
  const strategyNote = activeWager
    ? `目前是算力加碼：答對 +${activeReward} GPU，答錯 −${activePenalty} GPU。`
    : `目前是穩健作答：答對 +${activeReward} GPU，答錯 −${activePenalty} GPU。`;
  const hintNote = hintUsed ? "已使用影片提示，答對獎勵減半（四捨五入）。" : "";
  const headline = result
    ? result.correct
      ? `✅ ${result.wager ? "加碼答對" : "答對了"} +${activeReward} GPU`
      : result.revealed
        ? "📖 一起看答案（不計分）"
        : `❌ ${result.wager ? "加碼答錯" : "答錯了"} −${activePenalty} GPU`
    : "";

  const givenText = result?.given
    ? `${result.given}．${optionLabel(question, result.given)}`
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
            {canHint && (
              <div className="quiz-hint-controls">
                <button
                  className="btn"
                  type="button"
                  onClick={toggleHint}
                  aria-expanded={videoOpen}
                  aria-controls="quiz-video-panel"
                >
                  {hintUsed ? (videoOpen ? "收起影片提示" : "再看影片提示") : "看影片提示"}
                </button>
                <span className={`quiz-hint-note${hintUsed ? " used" : ""}`}>
                  {hintUsed
                    ? `已使用影片提示：答對獎勵減半（穩健 +${steadyRewardShown} GPU／加碼 +${doubleRewardShown} GPU，四捨五入）`
                    : "看完仍可作答；答對獎勵減半（四捨五入）。"}
                </span>
              </div>
            )}
            {videoOpen && <QuestionHintPanel question={question} video={video} />}

            {/* 作答策略：預設穩健；加碼的獎勵與罰則加倍，選項以文字明示不靠顏色。 */}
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
                <span className="quiz-strategy-effect">答對 +{steadyRewardShown} GPU・答錯 −{wrongPenalty} GPU</span>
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
                  {hintUsed ? "答對" : "獎勵與罰則加倍：答對"} +{doubleRewardShown} GPU・答錯 −{doublePenalty} GPU
                </span>
              </label>
            </fieldset>
            <div className="card-options quiz-options" role="group" aria-label="選一個最合適的答案" aria-describedby="quiz-feedback">
              {question.options.map((option, index) => (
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
            <p className={`quiz-feedback ${error ? "wrong" : "neutral"}`} id="quiz-feedback" role="status" aria-live="polite">
              {error || `${selected
                ? `已選 ${selected.id}．${selected.label}。按「送出答案」確認。`
                : "請選一個最合適的答案，送出後再公布結果。"}${strategyNote}${hintNote}`}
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
              {result.correct && hintUsed && (
                <p className="quiz-note">
                  已使用影片提示：獎勵減半後為 +{activeReward} GPU（四捨五入）。
                </p>
              )}
              {result.wager && !result.revealed && (
                <p className="quiz-note">
                  {result.correct
                    ? "獎勵由銀行撥付；銀行 GPU 不足時只撥剩餘。"
                    : "罰則最多扣到 0 GPU；歸零立即破產結束。"}
                </p>
              )}
            </div>
            {!result.correct && !result.revealed && canHint && (
              <div className="quiz-hint-controls quiz-review-controls">
                <button
                  className="btn"
                  type="button"
                  onClick={() => setVideoOpen((open) => !open)}
                  aria-expanded={videoOpen}
                  aria-controls="quiz-video-panel"
                >
                  {videoOpen ? "收起複習影片" : "看影片複習"}
                </button>
                <span className="quiz-hint-note">
                  可選擇要不要播放影片複習，不影響已結算的分數。
                </span>
              </div>
            )}
            {videoOpen && <QuestionHintPanel question={question} video={video} />}
            <div className="modal-actions">
              <button ref={continueRef} className="btn primary" type="button" onClick={continueTurn}>
                繼續
              </button>
            </div>
          </>
        )}
        <p className="sr-only quiz-announcer" role="status" aria-live="polite">
          {meta}。{question.text}
          。選項：{question.options.map((option) => `${option.id}．${option.label}`).join("；")}
        </p>
      </div>
    </div>
  );
}
