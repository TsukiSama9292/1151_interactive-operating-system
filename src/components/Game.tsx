"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  PHASE, createGame, canRoll, passSkippedTurn, rollDice, resolveQuiz, resolveCard,
  quizReward, expectedTile, attachBoard,
} from "../lib/core";
import { applyDetectedMove, isDiceMatch, isMoveForCurrentPlayer } from "../lib/flow";
import { walkPlan } from "../lib/board-animation";
import * as camera from "../lib/camera";
import { createArScene, isWebGLAvailable, prefersReducedMotion } from "../lib/ar-scene";
import { effectSpec } from "../lib/ar-content";
import { config, board, questions, cards, vision } from "../lib/data";
import { formatDetectionSummary } from "../lib/ui";
import { popSnapshot, pushSnapshot, sealSnapshots, undoStatus } from "../lib/undo";
import * as storage from "../lib/storage";
import type { DetectedTile, GameContext, GameState } from "../lib/types";
import Board3D from "./Board3D";
import BoardView from "./Board";
import CardPanel from "./CardPanel";
import DiceRow from "./DiceRow";
import GameOverPanel from "./GameOverPanel";
import Minimap from "./Minimap";
import PlayerList from "./PlayerList";
import QuizPanel from "./QuizPanel";
import TileNav from "./TileNav";

const ctx: GameContext = { config, board, questions, cards, vision };

// 玩家一律以編號稱呼，不使用職業名稱。
function playerName(index: number): string {
  return `玩家 ${index + 1}`;
}

function freshGame(count: number): GameState {
  return attachBoard(
    createGame({ players: Array.from({ length: count }, (_, i) => playerName(i)), config, board, cards }),
    board
  );
}

export default function Game() {
  const [state, setState] = useState<GameState | null>(null);
  const [playerCount, setPlayerCount] = useState(config.playersMin + 1);
  const [cvStatus, setCvStatus] = useState("");
  const [overOpen, setOverOpen] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [cvSummary, setCvSummary] = useState("");
  const [lastDetection, setLastDetection] = useState<DetectedTile[]>([]);
  const [undoStack, setUndoStack] = useState<GameState[]>([]);
  // null＝尚未偵測（SSR／首次載入），false＝2D 降級，true＝3D 主視角。
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [animation, setAnimation] = useState<"dice" | "walk" | null>(null);
  const [walkView, setWalkView] = useState<{ tile: number; lit: number[] } | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ index: number; key: number } | null>(null);
  const focusSeq = useRef(0);
  const animationRef = useRef<{ expected: number; path: number[]; index: number; timer: ReturnType<typeof setTimeout> | null } | null>(null);
  const lastDetectionRef = useRef<DetectedTile[]>([]);
  const cornersRef = useRef<number[][]>([]);
  const [fx, setFx] = useState<{ icon: string; label: string } | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const arSceneRef = useRef<ReturnType<typeof createArScene> | null>(null);
  const rafRef = useRef(0);
  const fxTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const generation = useRef(0);
  const stateRef = useRef<GameState | null>(null);
  const undoRef = useRef<GameState[]>([]);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => () => {
    if (animationRef.current?.timer) clearTimeout(animationRef.current.timer);
  }, []);

  const cleanupDetection = useCallback(() => {
    generation.current += 1;
    camera.stop(videoRef.current);
    camera.releaseDetection();
    cornersRef.current = [];
    setCvSummary("");
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
    arSceneRef.current?.dispose();
    arSceneRef.current = null;
    if (fxTimer.current) clearTimeout(fxTimer.current);
    setFx(null);
  }, []);

  // AR 只讀狀態與辨識資料；WebGL 不可用時回 null 並告知玩家，不影響回合流程。
  const ensureArScene = useCallback(() => {
    if (arSceneRef.current) return arSceneRef.current;
    if (!isWebGLAvailable()) {
      setCvStatus("WebGL 不可用：已停用 3D 疊合，棋盤操作不受影響。");
      return null;
    }
    const box = canvasRef.current?.getBoundingClientRect();
    const scene = createArScene(canvasRef.current, {
      width: box?.width || 320,
      height: box?.height || 180,
      reducedMotion: prefersReducedMotion(),
    });
    arSceneRef.current = scene;
    if (scene && !rafRef.current) {
      const animate = () => {
        // 跟隨使用者即時切換的 prefers-reduced-motion。
        arSceneRef.current?.setReducedMotion(prefersReducedMotion());
        arSceneRef.current?.render();
        rafRef.current = requestAnimationFrame(animate);
      };
      rafRef.current = requestAnimationFrame(animate);
    }
    return scene;
  }, []);

  const updateAr = useCallback((result: { corners: number[][]; tiles: DetectedTile[] }, snapshot = stateRef.current) => {
    if (!result.corners || result.corners.length < 4) return;
    const scene = ensureArScene();
    if (!scene || !snapshot) return;
    const box = canvasRef.current?.getBoundingClientRect();
    const video = videoRef.current;
    scene.update(
      result.corners,
      snapshot.players.map((player, index) => ({
        id: vision.playerIds[index],
        tile: player.position,
      })),
      vision,
      {
        srcWidth: video?.videoWidth || 1280,
        srcHeight: video?.videoHeight || 1040,
        width: box?.width || 320,
        height: box?.height || 180,
      },
      { board, players: snapshot.players, state: snapshot }
    );
  }, [ensureArScene]);

  // 每次狀態變更都用最後四角刷新光環／指示，不只在 CV 穩定幀才更新。
  useEffect(() => {
    if (!state || cornersRef.current.length < 4) return;
    updateAr(
      {
        corners: cornersRef.current,
        tiles: state.players.map((player, index) => ({ id: vision.playerIds[index], tile: player.position })),
      },
      state
    );
  }, [state, updateAr]);

  function triggerEffect(kind: "quizCorrect" | "quizWrong" | "card") {
    const spec = effectSpec(kind, { reducedMotion: prefersReducedMotion() });
    setFx({ icon: spec.icon, label: spec.label });
    if (fxTimer.current) clearTimeout(fxTimer.current);
    fxTimer.current = setTimeout(() => setFx(null), spec.duration);
    arSceneRef.current?.effect(spec);
    arSceneRef.current?.render();
  }

  function skipEffect() {
    if (fxTimer.current) clearTimeout(fxTimer.current);
    setFx(null);
    arSceneRef.current?.skipEffect();
  }

  function cancelAnimation() {
    const animation = animationRef.current;
    if (animation?.timer) clearTimeout(animation.timer);
    animationRef.current = null;
    setAnimation(null);
    setWalkView(null);
  }

  // 動畫結束（或跳過）後才套用移動；狀態機仍是唯一裁決者。
  function finishMove() {
    const animation = animationRef.current;
    if (!animation) return;
    if (animation.timer) clearTimeout(animation.timer);
    animationRef.current = null;
    setAnimation(null);
    setWalkView(null);
    const currentState = stateRef.current;
    if (!currentState || currentState.phase !== PHASE.MOVING) return;
    const detected = lastDetectionRef.current.find((tile) =>
      isMoveForCurrentPlayer(currentState, tile.id, tile.tile, vision)
    );
    if ((cameraOn || fakeCvEnabled()) && detected && !isDiceMatch(currentState, detected.tile, ctx)) {
      setCvStatus(`辨識到格位 ${detected.tile}，與骰子落點不符，已忽略；請手動選格。`);
      return;
    }
    advance(applyDetectedMove(currentState, animation.expected, ctx));
  }

  function startWalk() {
    const animation = animationRef.current;
    if (!animation) return;
    setAnimation("walk");
    const step = () => {
      const active = animationRef.current;
      if (!active) return;
      if (active.index >= active.path.length) {
        finishMove();
        return;
      }
      const tile = active.path[active.index];
      setWalkView({ tile, lit: active.path.slice(0, active.index + 1) });
      active.index += 1;
      active.timer = setTimeout(step, config.walkStepMs);
    };
    step();
  }

  function beginRollAnimation(rolled: GameState) {
    const player = stateRef.current?.players[rolled.turnIndex];
    if (!player) return;
    const plan = walkPlan(player.position, rolled.dice, rolled.boardSize, config.walkStepMs);
    animationRef.current = {
      expected: expectedTile(rolled, rolled.boardSize),
      path: plan.path,
      index: 0,
      timer: null,
    };
    if (prefersReducedMotion()) {
      finishMove();
      return;
    }
    setAnimation("dice");
    animationRef.current.timer = setTimeout(startWalk, config.diceRollMs);
  }

  function skipAnimation() {
    finishMove();
  }

  // 撤回＝還原上一筆快照；動畫或特效播放中由 undoStatus 擋下，先跳過即可撤回。
  function undoLastStep() {
    const currentState = stateRef.current;
    if (!currentState) return;
    if (!undoStatus(undoRef.current, currentState, fx !== null || animation !== null).canUndo) return;
    cancelAnimation();
    const { state: restored, rest } = popSnapshot(undoRef.current);
    undoRef.current = rest;
    setUndoStack(rest);
    storage.saveUndo(rest);

    setOverOpen(false);
    setCvStatus("");
    setFx(null);
    if (fxTimer.current) clearTimeout(fxTimer.current);
    stopDetection();
    // 還原走與一般轉移相同的套用路徑，但不推入快照（否則撤回會原地打轉）。
    advance(restored, { snapshot: false });
  }

  useEffect(() => {
    const onResize = () => {
      const box = canvasRef.current?.getBoundingClientRect();
      arSceneRef.current?.resize(box?.width || 320, box?.height || 180);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // 測試接縫：?fakeCv=1 用骰子落點代替真實辨識；?fakeCvTile=<n> 刻意回傳錯誤落點，
  // 供 E2E 驗證「落點不一致時忽略、可手動確認覆蓋」。不依賴 effect，事件發生時直接讀 URL。
  function fakeCvEnabled() {
    if (typeof window === "undefined") return false;
    const params = new URLSearchParams(window.location.search);
    return params.get("fakeCv") === "1" || params.has("fakeCvTile");
  }

  useEffect(() => {
    window.addEventListener("pagehide", cleanupDetection);
    return () => {
      window.removeEventListener("pagehide", cleanupDetection);
      cleanupDetection();
    };
  }, [cleanupDetection]);

  // WebGL 偵測只在瀏覽器進行；SSR 先顯示載入畫面，避免 hydration 不一致。
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setWebgl(isWebGLAvailable());
  }, []);

  // SSR 不碰 localStorage；載入與續玩只發生在使用者瀏覽器。
  // 此 setState 只在掛載時初始化一次，不是外部訂閱的連鎖更新。
  useEffect(() => {
    const saved = storage.load(config, board.tiles.length);
    const next: GameState = saved ? attachBoard(saved, board) : freshGame(config.playersMin + 1);
    // 主存檔不存在或 schema 不符時，撤回堆疊也不能單獨存活，否則會還原到另一場舊局。
    const savedUndo = saved ? storage.loadUndo(config, board.tiles.length) : [];
    if (!saved) storage.clearUndo();
    undoRef.current = savedUndo;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUndoStack(savedUndo);
    setState(next);
    if (next.phase === PHASE.OVER) setOverOpen(true);
  }, []);

  const advance = useCallback((next: GameState, options?: { snapshot?: boolean; reset?: boolean }) => {
    const prev = stateRef.current;
    let stack = undoRef.current;
    if (options?.reset) {
      stack = [];
    } else if (prev && options?.snapshot !== false) {
      // 本回合第一次擲骰：封存上一回合快照，只留本回合可撤回的步驟。
      if (prev.phase === PHASE.WAIT_ROLL && next.phase === PHASE.MOVING) {
        stack = sealSnapshots(stack, prev.turnSeq);
      }
      stack = pushSnapshot(stack, prev, config.undoDepth);
    }
    undoRef.current = stack;
    setUndoStack(stack);
    storage.saveUndo(stack);

    const attached = attachBoard(next, board);
    // 同步給非同步辨識迴圈，避免它讀到換手前的舊 phase。
    stateRef.current = attached;
    setState(attached);
    storage.save(attached);
    if (attached.phase === PHASE.OVER) setOverOpen(true);
  }, []);

  const handleBoardReady = useCallback((available: boolean) => {
    if (!available) setWebgl(false);
  }, []);

  // 辨識結果同步寫入 ref：動畫結束當下（setTimeout／rAF 回呼）要讀最新值，不等 React effect。
  const setDetection = useCallback((tiles: DetectedTile[]) => {
    lastDetectionRef.current = tiles;
    setLastDetection(tiles);
  }, []);

  function stopDetection() {
    generation.current += 1;
    setDetection([]);
  }

  // 每 100ms 分析一幀；只回事件資料，真正的轉移仍走 flow/core。
  async function runDetection() {
    const gen = ++generation.current;
    try {
      const cv = fakeCvEnabled() ? null : await camera.loadOpenCV();
      while (gen === generation.current && stateRef.current?.phase === PHASE.MOVING) {
        const currentState = stateRef.current!;
        let tiles: DetectedTile[] | undefined;
        if (fakeCvEnabled()) {
          const forced = new URLSearchParams(window.location.search).get("fakeCvTile");
          const forcedTile = forced === null ? null : Number(forced);
          const expected = expectedTile(currentState, currentState.boardSize);
          tiles = [{
            id: vision.playerIds[currentState.turnIndex],
            tile: forcedTile !== null && Number.isInteger(forcedTile) && forcedTile >= 0 && forcedTile < currentState.boardSize
              ? forcedTile
              : expected,
          }];
          // 假辨識每一幀都視為穩定，讓「手動確認」能覆蓋不一致的落點（E2E 用）。
          setDetection(tiles);
        } else {
          if (!camera.isRunning()) break;
          const result = camera.detectBoard(videoRef.current, cv, vision);
          setCvSummary(
            formatDetectionSummary(
              result
                ? {
                    markers: result.markers,
                    corners: result.corners.length,
                    cornerTotal: vision.cornerIds.length,
                    players: result.players,
                  }
                : null
            )
          );
          if (result?.stable) {
            cornersRef.current = result.corners;
            setDetection(result.tiles);
            updateAr({ corners: result.corners, tiles: result.tiles });
          }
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
            cancelAnimation();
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
      setCvSummary("");
      return;
    }
    try {
      // 只在這一步（使用者點擊）索取攝影機權限。
      if (!fakeCvEnabled()) await camera.start(videoRef.current!);
      setCameraOn(true);
      setCvStatus(fakeCvEnabled()
        ? (new URLSearchParams(window.location.search).has("fakeCvTile")
            ? "假辨識模式：已指定覆蓋落點，請以「手動確認」套用。"
            : "假辨識模式：以骰子落點自動移動。")
        : "攝影機已開啟：ArUco 定位＋代表物格位辨識");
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
    if (!state || !canRoll(state) || animation) return;
    setCvStatus("");
    setDetection([]);
    camera.resetDetection();
    const rolled = rollDice(state, config);
    advance(rolled);
    beginRollAnimation(rolled);
    if (cameraOn || fakeCvEnabled()) void runDetection();
  }

  function manualMove(index: number) {
    if (!state || state.phase !== PHASE.MOVING) return;
    // 手動選格即視為跳過動畫，仍走同一條核心移動路徑。
    cancelAnimation();
    const next = applyDetectedMove(state, index, ctx);
    if (next === state) return;
    setCvStatus("");
    advance(next);
  }

  function manualConfirm() {
    const currentState = stateRef.current;
    if (!currentState || currentState.phase !== PHASE.MOVING || lastDetection.length === 0) {
      setCvStatus("尚未辨識到代表物，請直接點棋盤格位或用方向鍵選格。");
      return;
    }
    const move = lastDetection.find((tile) =>
      isMoveForCurrentPlayer(currentState, tile.id, tile.tile, vision)
    );
    if (move) {
      stopDetection();
      advance(applyDetectedMove(currentState, move.tile, ctx));
    } else {
      setCvStatus("目前玩家尚未移動，或代表物仍在原格。");
    }
  }

  function answerQuiz(correct: boolean, given: string, revealed: boolean) {
    if (!state || state.phase !== PHASE.QUIZ) return;
    const isCorrect = correct && !revealed;
    triggerEffect(isCorrect ? "quizCorrect" : "quizWrong");
    advance(resolveQuiz(state, { correct: isCorrect, given, config }));
  }

  function closeCard() {
    if (!state || state.phase !== PHASE.CARD) return;
    triggerEffect("card");
    advance(resolveCard(state, ctx));
  }

  function skipTurn() {
    if (!state || state.phase !== PHASE.WAIT_ROLL || state.players[state.turnIndex].skipTurns <= 0) return;
    advance(passSkippedTurn(state));
  }

  function startNewGame() {
    cancelAnimation();
    setOverOpen(false);
    setCvStatus("");
    storage.clear();
    advance(freshGame(playerCount), { reset: true });
  }

  function clearSave() {
    storage.clear();
    startNewGame();
  }

  const pending = state?.pending;
  const current = state ? state.players[state.turnIndex] : null;
  const undoAvailability = state
    ? undoStatus(undoStack, state, fx !== null || animation !== null)
    : { canUndo: false, reason: "" };
  const skipped = state?.phase === PHASE.WAIT_ROLL && current ? current.skipTurns > 0 : false;
  const hintLine = !state || !current ? "" :
    skipped ? `${current.name} 暫停一回合，請點「跳過本回合」換手` :
    state.phase === PHASE.WAIT_ROLL ? `${current.name}，請擲骰（或點棋盤格位手動移動）` :
    state.phase === PHASE.MOVING
      ? (animation
          ? `${current.name}：代表物自動前進中，可跳過動畫或直接點格位`
          : `${current.name}：請點格位移動代表物，或按「手動確認」`)
      :
    state.phase === PHASE.OVER ? "遊戲結束" : "";

  if (!state || !current) {
    return <main className="next-shell"><p>載入中…</p></main>;
  }

  return (
    <>
      <header className="topbar">
        <h1>大富翁 <span className="accent">AI 通識教育</span></h1>
        <div className="topbar-actions">
          <label className="player-count">
            人數
            <select
              aria-label="玩家人數"
              value={state?.players.length ?? playerCount}
              onChange={(event) => {
                const n = Number(event.target.value);
                setPlayerCount(n);
                storage.clear();
                cancelAnimation();
                setOverOpen(false);
                setCvStatus("");
                advance(freshGame(n), { reset: true });
              }}
            >
              {Array.from({ length: config.playersMax - config.playersMin + 1 }, (_, i) => config.playersMin + i).map((n) => (
                <option key={n} value={n}>{n} 人</option>
              ))}
            </select>
          </label>
          <button className="btn ghost" type="button" onClick={startNewGame}>新遊戲</button>
          <button className="btn ghost" type="button" onClick={clearSave}>清除存檔</button>
          <button
            className="btn ghost"
            type="button"
            aria-pressed={cameraOn}
            disabled={animation !== null}
            aria-describedby={animation !== null ? "animation-reason" : undefined}
            onClick={() => void toggleCamera()}
          >
            {cameraOn ? "關閉辨識" : "啟動辨識"}
          </button>
        </div>
      </header>

      <main className="layout">
        <section className="board-pane" aria-label="棋盤">
          {state.banner && <div className="banner" role="status" aria-live="polite">{state.banner}</div>}
          {webgl === null && (
            <div className="board-loading-panel" role="status">載入棋盤中…</div>
          )}
          {webgl === true && (
            <>
              <div className="board-stage">
                <Board3D
                  board={board}
                  players={state.players}
                  turnIndex={state.turnIndex}
                  walkTile={walkView?.tile ?? null}
                  litTiles={walkView?.lit ?? undefined}
                  dice={{ value: state.dice, rolling: animation === "dice" }}
                  followIndex={walkView?.tile ?? null}
                  focusRequest={focusRequest}
                  enabled={state.phase === PHASE.MOVING}
                  onSelect={manualMove}
                  onReady={handleBoardReady}
                />
                <Minimap
                  board={board}
                  players={state.players}
                  turnIndex={state.turnIndex}
                  moveTarget={state.phase === PHASE.MOVING ? expectedTile(state, state.boardSize) : null}
                  onInspect={(index) => setFocusRequest({ index, key: ++focusSeq.current })}
                  onMove={manualMove}
                />
              </div>
              <TileNav board={board} enabled={state.phase === PHASE.MOVING} onSelect={manualMove} />
            </>
          )}
          {webgl === false && (
            <>
              <p className="fallback-note" role="status">2D 模式：此瀏覽器不支援 WebGL，所有規則與操作不受影響。</p>
              <BoardView
                board={board}
                questionReward={config.questionReward}
                players={state.players}
                enabled={state.phase === PHASE.MOVING}
                onSelect={manualMove}
              />
            </>
          )}
          <DiceRow
            canRoll={canRoll(state) && animation === null}
            moving={state.phase === PHASE.MOVING}
            animating={animation !== null}
            skipReason={animation !== null ? "動畫播放中：其他行動先暫停，可按「跳過動畫」立即完成。" : ""}
            dice={state.dice}
            hint={hintLine}
            cvStatus={cvStatus}
            canUndo={undoAvailability.canUndo}
            undoReason={undoAvailability.reason}
            onRoll={doRoll}
            onConfirm={manualConfirm}
            onUndo={undoLastStep}
            onSkip={skipAnimation}
          />
          {skipped && (
            <div className="skip-row">
              <button className="btn primary" type="button" onClick={skipTurn}>跳過本回合</button>
            </div>
          )}
          {fx && (
            <>
              <p className="fx-label" role="status" aria-live="polite">{fx.icon} {fx.label}</p>
              <button className="btn ghost" type="button" onClick={skipEffect}>跳過特效</button>
            </>
          )}
        </section>

        <aside className="side">
          <PlayerList players={state.players} turnIndex={state.turnIndex} active={state.phase !== PHASE.OVER} board={board} bank={state.bank} gpuTotal={config.gpuTotal} />
          <section className="panel ar-panel" hidden={!cameraOn}>
            <h2>AR 辨識</h2>
            <div className="cam-wrap">
              <video ref={videoRef} playsInline muted autoPlay />
              <canvas ref={canvasRef} className="ar-canvas" aria-hidden="true" />
            </div>
            <p className="detection-summary">{cvSummary || "攝影機已開啟，等待辨識…"}</p>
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
          reward={quizReward(pending.question, config)}
          wrongPenalty={config.wrongPenalty}
          onAnswer={answerQuiz}
        />
      )}
      {pending?.kind === "card" && (
        <CardPanel card={pending.card} deck={pending.deck} onOk={closeCard} />
      )}
      {state.phase === PHASE.OVER && overOpen && (
        <GameOverPanel state={state} questions={questions.questions} onClose={() => setOverOpen(false)} />
      )}
    </>
  );
}
