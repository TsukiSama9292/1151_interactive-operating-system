"use client";

import { useCallback, useEffect, useState } from "react";
import {
  PHASE, createGame, canRoll, rollDice, resolveQuiz, resolveCard, resolveStation,
  useHint as grantHint, quizReward, attachBoard,
} from "../lib/core";
import { applyDetectedMove } from "../lib/flow";
import { config, board, questions, cards, vision } from "../lib/data";
import * as storage from "../lib/storage";
import type { GameContext, GameState } from "../lib/types";
import BoardView from "./Board";
import CardPanel from "./CardPanel";
import DiceRow from "./DiceRow";
import GameOverPanel from "./GameOverPanel";
import PlayerList from "./PlayerList";
import QuizPanel from "./QuizPanel";
import StationPanel from "./StationPanel";

const ctx: GameContext = { config, board, questions, cards, vision };

function initialState(): GameState {
  return attachBoard(
    createGame({ players: ["玩家1", "玩家2", "玩家3"], config, board, cards }),
    board
  );
}

export default function Game() {
  const [state, setState] = useState<GameState | null>(null);
  const [cvStatus, setCvStatus] = useState("");
  const [overOpen, setOverOpen] = useState(false);

  // SSR 不碰 localStorage；載入與續玩只發生在使用者瀏覽器。
  // 此 setState 只在掛載時初始化一次，不是外部訂閱的連鎖更新。
  useEffect(() => {
    const saved = storage.load();
    const next: GameState = saved ? attachBoard(saved, board) : initialState();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState(next);
    if (next.phase === PHASE.OVER) setOverOpen(true);
  }, []);

  const advance = useCallback((next: GameState) => {
    const attached = attachBoard(next, board);
    setState(attached);
    storage.save(attached);
    if (attached.phase === PHASE.OVER) setOverOpen(true);
  }, []);

  function doRoll() {
    if (!state || !canRoll(state)) return;
    setCvStatus("");
    advance(rollDice(state, config));
  }

  function manualMove(index: number) {
    if (!state || state.phase !== PHASE.MOVING) return;
    const next = applyDetectedMove(state, index, ctx);
    if (next === state) return;
    setCvStatus("");
    advance(next);
  }

  function manualConfirm() {
    setCvStatus("尚未辨識到棋子，請直接點棋盤格位或用方向鍵選格。");
  }

  function answerQuiz(correct: boolean) {
    if (!state || state.phase !== PHASE.QUIZ) return;
    advance(resolveQuiz(state, { correct, config }));
  }

  function applyQuizHint() {
    if (!state || state.phase !== PHASE.QUIZ || state.hintUsed) return;
    // 提示與減半獎勵的規則都在 core；UI 只接線與存檔。
    const next: GameState = grantHint(state, config);
    setState(next);
    storage.save(next);
  }

  function closeCard() {
    if (!state || state.phase !== PHASE.CARD) return;
    advance(resolveCard(state, ctx));
  }

  function stationAction(action: "buy" | "pay" | "decline") {
    if (!state || state.phase !== PHASE.STATION) return;
    advance(resolveStation(state, { action, config }));
  }

  function startNewGame() {
    setOverOpen(false);
    setCvStatus("");
    storage.clear();
    advance(initialState());
  }

  function clearSave() {
    storage.clear();
    startNewGame();
  }

  const pending = state?.pending;
  const current = state ? state.players[state.turnIndex] : null;
  const hintLine = !state || !current ? "" :
    state.phase === PHASE.WAIT_ROLL ? `${current.name}，請擲骰（或點棋盤格位手動移動）` :
    state.phase === PHASE.MOVING ? `${current.name}：請移動棋子，可點格位或按「手動確認」` :
    state.phase === PHASE.OVER ? "遊戲結束" : "";

  if (!state || !current) {
    return <main className="next-shell"><p>載入中…</p></main>;
  }

  return (
    <>
      <header className="topbar">
        <h1>大富翁 <span className="accent">AI 通識教育</span></h1>
        <div className="topbar-actions">
          <button className="btn ghost" type="button" onClick={startNewGame}>新遊戲</button>
          <button className="btn ghost" type="button" onClick={clearSave}>清除存檔</button>
          <button
            className="btn ghost"
            type="button"
            onClick={() => setCvStatus("攝影機辨識由 CV 管線提供；目前可用滑鼠或方向鍵選格。")}
          >
            啟動辨識
          </button>
        </div>
      </header>

      <main className="layout">
        <section className="board-pane" aria-label="棋盤">
          {state.banner && <div className="banner" role="status" aria-live="polite">{state.banner}</div>}
          <BoardView
            board={board}
            players={state.players}
            enabled={state.phase === PHASE.MOVING}
            onSelect={manualMove}
          />
          <DiceRow
            canRoll={canRoll(state)}
            moving={state.phase === PHASE.MOVING}
            dice={state.dice}
            hint={hintLine}
            cvStatus={cvStatus}
            onRoll={doRoll}
            onConfirm={manualConfirm}
          />
        </section>

        <aside className="side">
          <PlayerList players={state.players} turnIndex={state.turnIndex} active={state.phase !== PHASE.OVER} />
          <section className="panel">
            <h2>事件紀錄</h2>
            <ol className="log">
              {[...state.log].reverse().slice(0, 30).map((entry, index) => <li key={index}>{entry}</li>)}
            </ol>
          </section>
        </aside>
      </main>

      {pending?.kind === "quiz" && (
        <QuizPanel
          key={pending.question.id}
          pending={pending}
          hintUsed={state.hintUsed}
          reward={quizReward(pending.question, config, pending.bonus)}
          onAnswer={answerQuiz}
          onHint={applyQuizHint}
        />
      )}
      {pending?.kind === "card" && (
        <CardPanel card={pending.card} deck={pending.deck} onOk={closeCard} />
      )}
      {pending?.kind === "station" && (
        <StationPanel
          pending={pending}
          players={state.players}
          current={current}
          onAction={stationAction}
        />
      )}
      {state.phase === PHASE.OVER && overOpen && <GameOverPanel state={state} onClose={() => setOverOpen(false)} />}
    </>
  );
}
