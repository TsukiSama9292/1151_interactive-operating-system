"use client";

import { rankPlayers } from "../lib/core";
import type { GameState, Question } from "../lib/types";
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
  const mistakes = state.players.flatMap((player) =>
    player.stats.attempts
      .filter((a) => !a.correct)
      .map((a) => ({ player: player.name, ...a }))
  );

  return (
    <div className="modal">
      <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="over-title" ref={dialog}>
        <h2 id="over-title">遊戲結束</h2>
        <ol className="log">
          {ranking.map((row: { ids: string[]; name: string; gpu: number; correct: number }, index: number) => (
            <li key={row.ids.join(",")}>
              {index + 1}. {row.name} — {row.gpu} GPU・答對 {row.correct} 題{state.winnerIds.includes(row.ids[0]) ? " 🏆" : ""}
            </li>
          ))}
        </ol>

        <h3>各主題表現</h3>
        <ul className="log">
          {state.players.map((player) => (
            <li key={player.id}>
              {player.name}：
              {Object.entries(player.stats.topics).length
                ? Object.entries(player.stats.topics).map(([t, c]) => `${t} ${c}`).join("・")
                : "尚未答對任何主題"}
            </li>
          ))}
        </ul>

        <h3>錯題回顧</h3>
        {mistakes.length === 0 ? (
          <p className="card-knowledge">本局沒有答錯的題目，太厲害了！</p>
        ) : (
          <ul className="log">
            {mistakes.map((m, i) => {
              const q = byId.get(m.questionId);
              return (
                <li key={`${m.player}-${m.questionId}-${i}`}>
                  {m.player}｜{q ? q.text : m.questionId}
                  <br />你的答案：{m.given || "（空白）"}｜正解：{q ? q.answers[0] : "—"}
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
