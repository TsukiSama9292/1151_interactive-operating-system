"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  PHASE, createGame, canRoll, rollDice, resolveQuiz, resolveCard, resolveStation,
  useHint as grantHint, quizReward, expectedTile, attachBoard,
} from "../lib/core";
import { applyDetectedMove, isDiceMatch, isMoveForCurrentPlayer } from "../lib/flow";
import * as camera from "../lib/camera";
import { config, board, questions, cards, vision } from "../lib/data";
import * as storage from "../lib/storage";
import type { DetectedTile, GameContext, GameState } from "../lib/types";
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
  const [cameraOn, setCameraOn] = useState(false);
  const [lastDetection, setLastDetection] = useState<DetectedTile[]>([]);
  const videoRef = useRef<HTMLVideoElement>(null);
  const generation = useRef(0);
  const fakeCv = useRef(false);
  const stateRef = useRef<GameState | null>(null);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const cleanupDetection = useCallback(() => {
    generation.current += 1;
    camera.stop(videoRef.current);
    camera.releaseDetection();
  }, []);

  // 測試接縫：?fakeCv=1 用骰子落點代替真實辨識；SSR 不碰 window。
  useEffect(() => {
    fakeCv.current = new URLSearchParams(window.location.search).get("fakeCv") === "1";
    window.addEventListener("pagehide", cleanupDetection);
    return () => {
      window.removeEventListener("pagehide", cleanupDetection);
      cleanupDetection();
    };
  }, [cleanupDetection]);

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

  function stopDetection() {
    generation.current += 1;
    setLastDetection([]);
  }

  // 每 100ms 分析一幀；只回事件資料，真正的轉移仍走 flow/core。
  async function runDetection() {
    const gen = ++generation.current;
    try {
      const cv = fakeCv.current ? null : await camera.loadOpenCV();
      while (gen === generation.current && stateRef.current?.phase === PHASE.MOVING) {
        const currentState = stateRef.current!;
        let tiles: DetectedTile[] | undefined;
        if (fakeCv.current) {
          tiles = [{
            id: vision.playerIds[currentState.turnIndex],
            tile: expectedTile(currentState, currentState.boardSize),
          }];
        } else {
          if (!camera.isRunning()) break;
          const result = camera.detectBoard(videoRef.current, cv, vision);
          if (result?.stable) setLastDetection(result.tiles);
          tiles = result?.tiles;
        }
        const move = (tiles ?? []).find((tile) =>
          isMoveForCurrentPlayer(currentState, tile.id, tile.tile, vision)
        );
        if (move) {
          if (!isDiceMatch(currentState, move.tile, ctx)) {
            setCvStatus(`辨識到格位 ${move.tile}，與骰子落點不符，已忽略；請手動選格。`);
          } else {
            stopDetection();
            advance(applyDetectedMove(currentState, move.tile, ctx, { requireDiceMatch: true }));
            return;
          }
        }
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    } catch (error) {
      if (gen === generation.current) {
        setCvStatus(`辨識不可用（${(error as Error).message}），請手動選格。`);
      }
    }
  }

  async function toggleCamera() {
    if (cameraOn) {
      cleanupDetection();
      setCameraOn(false);
      setCvStatus("");
      return;
    }
    try {
      // 只在這一步（使用者點擊）索取攝影機權限。
      if (!fakeCv.current) await camera.start(videoRef.current!);
      setCameraOn(true);
      setCvStatus(fakeCv.current ? "假辨識模式：以骰子落點自動移動。" : "攝影機已開啟：ArUco 定位＋棋子格位辨識");
      void runDetection();
    } catch (error) {
      const code = (error as { code?: string }).code;
      setCvStatus(
        code === "UNSUPPORTED"
          ? "此瀏覽器不支援攝影機，請改用滑鼠點選格位。"
          : "請允許攝影機，或改用滑鼠點選格位。"
      );
    }
  }

  function doRoll() {
    if (!state || !canRoll(state)) return;
    setCvStatus("");
    setLastDetection([]);
    camera.resetDetection();
    advance(rollDice(state, config));
    if (cameraOn || fakeCv.current) void runDetection();
  }

  function manualMove(index: number) {
    if (!state || state.phase !== PHASE.MOVING) return;
    const next = applyDetectedMove(state, index, ctx);
    if (next === state) return;
    setCvStatus("");
    advance(next);
  }

  function manualConfirm() {
    const currentState = stateRef.current;
    if (!currentState || currentState.phase !== PHASE.MOVING || lastDetection.length === 0) {
      setCvStatus("尚未辨識到棋子，請直接點棋盤格位或用方向鍵選格。");
      return;
    }
    const move = lastDetection.find((tile) =>
      isMoveForCurrentPlayer(currentState, tile.id, tile.tile, vision)
    );
    if (move) {
      stopDetection();
      advance(applyDetectedMove(currentState, move.tile, ctx));
    } else {
      setCvStatus("目前玩家尚未移動，或棋子仍在原格。");
    }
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
            aria-pressed={cameraOn}
            onClick={() => void toggleCamera()}
          >
            {cameraOn ? "關閉辨識" : "啟動辨識"}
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
          <section className="panel ar-panel" hidden={!cameraOn}>
            <h2>AR 辨識</h2>
            <div className="cam-wrap">
              <video ref={videoRef} playsInline muted />
              <canvas className="ar-canvas" aria-hidden="true" />
            </div>
          </section>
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
