"use client";

import { rankPlayers } from "../lib/core";
import { correctAnswerText, optionLabel } from "../lib/ui";
import type { GameState, Question } from "../lib/types";
import GpuChip from "./GpuChip";
import { useDialogFocus } from "./useDialogFocus";

interface GameOverPanelProps {
  state: GameState;
  questions: Question[];
  onClose: () => void;
}

export default function GameOverPanel({ state, questions, onClose }: GameOverPanelProps) {
  const ranking = rankPlayers(state);
  const dialog = useDialogFocus();
  const byId = new Map(questions.map((q) => [q.id, q]));
  const crisisLines = (state.log ?? []).filter((line) => line.includes("合作危機"));
  const totalWagers = state.players.reduce((sum, player) => sum + (player.stats.wagers?.double ?? 0), 0);
  // 直接看答案（revealed）只留作答歷史，不列入錯題（不給分也不扣分）。
  const mistakes = state.players.flatMap((player) =>
    player.stats.attempts
      .filter((a) => !a.correct && !a.revealed)
      .map((a) => ({ player: player.name, ...a }))
  );

  return (
    <div className="modal">
      <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="over-title" ref={dialog}>
        <h2 id="over-title">遊戲結束</h2>
        <ol className="log">
          {ranking.map((row: { ids: string[]; name: string; gpu: number; correct: number }, index: number) => {
            const names = row.ids
              .map((id) => state.players.find((pl) => pl.id === id)?.name ?? id)
              .join("、");
            const isWinner = row.ids.some((id) => state.winnerIds.includes(id));
            return (
              <li key={row.ids.join(",")}>
                {index + 1}. {names} — <GpuChip />{row.gpu} GPU・答對 {row.correct} 題{isWinner ? " 🏆" : ""}
              </li>
            );
          })}
        </ol>

        {state.players[0]?.stats.crises && (
          <p className="crisis-summary">
            全桌合作危機：觸發 {state.players[0].stats.crises.total} 次・成功 {state.players[0].stats.crises.success} 次
          </p>
        )}

        <h3>作答加碼</h3>
        {totalWagers === 0 ? (
          <p className="card-knowledge">本局沒有人使用算力加碼。</p>
        ) : (
          <ul className="log">
            {state.players.map((player) => (
              <li key={player.id}>
                {player.name}：加碼 {player.stats.wagers?.double ?? 0} 次・加碼答對 {player.stats.wagers?.correct ?? 0} 次・加碼答錯 {player.stats.wagers?.wrong ?? 0} 次
              </li>
            ))}
          </ul>
        )}

        {crisisLines.length > 0 && (
          <>
            <h3>合作危機紀錄</h3>
            <ul className="log crisis-log">
              {crisisLines.map((line, index) => <li key={`${index}-${line}`}>{line}</li>)}
            </ul>
          </>
        )}

        <h3>各主題表現（答對／總數）</h3>
        <ul className="log">
          {state.players.map((player) => {
            const byTopic = new Map<string, { correct: number; total: number }>();
            for (const a of player.stats.attempts) {
              if (a.revealed) continue;
              const topic = byId.get(a.questionId)?.topic ?? "未知";
              const entry = byTopic.get(topic) ?? { correct: 0, total: 0 };
              entry.total += 1;
              if (a.correct) entry.correct += 1;
              byTopic.set(topic, entry);
            }
            return (
              <li key={player.id}>
                {player.name}：
                {byTopic.size
                  ? [...byTopic.entries()].map(([topic, v]) => `${topic} ${v.correct}/${v.total}`).join("・")
                  : "尚未作答"}
              </li>
            );
          })}
        </ul>

        <h3>錯題回顧</h3>
        {mistakes.length === 0 ? (
          <p className="card-knowledge">本局沒有答錯的題目，太厲害了！</p>
        ) : (
          <ul className="log">
            {mistakes.map((m, i) => {
              const q = byId.get(m.questionId);
              // 選擇題記錄 option id，回顧時換成「A．選項文字」；填空題照原答案顯示。
              const optionId = q?.kind === "choice" ? m.optionId ?? m.given : undefined;
              const given = q && optionId
                ? `${optionId}．${optionLabel(q, optionId)}`
                : m.given || "（空白）";
              return (
                <li key={`${m.player}-${m.questionId}-${i}`}>
                  {m.player}｜{q ? q.text : m.questionId}
                  <br />你的答案：{given}｜正解：{q ? correctAnswerText(q) : "—"}
                  {q ? <><br />解析：{q.explanation}</> : null}
                </li>
              );
            })}
          </ul>
        )}
        <div className="modal-actions">
          <button className="btn primary" type="button" onClick={onClose}>查看棋盤</button>
        </div>
      </div>
    </div>
  );
}
