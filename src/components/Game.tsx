"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  PHASE, createGame, canRoll, passSkippedTurn, rollDice, resolveQuiz, resolveCard,
  quizReward, expectedTile, attachBoard,
} from "../lib/core";
import { applyDetectedMove, isDiceMatch, isMoveForCurrentPlayer } from "../lib/flow";
import { walkPlan } from "../lib/board-animation";
import * as camera from "../lib/camera";
import { createBlackFrameDetector } from "../lib/camera-diagnostics";
import { createArScene, isWebGLAvailable, prefersReducedMotion } from "../lib/ar-scene";
import { estimateArPose, isPoseUsable, poseToWorld } from "../lib/ar-pose";
import { nowMs, trackingLost } from "../lib/ar-tracking";
import { effectSpec } from "../lib/ar-content";
import { config, board, questions, cards, vision } from "../lib/data";
import { formatDetectionSummary } from "../lib/ui";
import { popSnapshot, pushSnapshot, sealSnapshots, undoStatus } from "../lib/undo";
import * as storage from "../lib/storage";
import { parseQualityTier, type QualityPreference } from "../lib/board-quality";
import type { DetectedTile, GameContext, GameState, QuizAnswer } from "../lib/types";
import Board3D from "./Board3D";
import BoardView from "./Board";
import CameraStage from "./CameraStage";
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

/** 每局開新局的亂數種子：以按下當下的時間（毫秒）播種，避免每局序列相同。
 * 局內仍由 seed+index 可重現（存檔續玩、撤回重現、測試可重現的核心設計不變）。 */
function newGameSeed(): number {
  return Date.now() >>> 0;
}

function freshGame(count: number): GameState {
  return attachBoard(
    createGame({
      players: Array.from({ length: count }, (_, i) => playerName(i)),
      config, board, cards,
      seed: newGameSeed(),
    }),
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
  // 四角定位進度（工單 13）：驅動取景引導；開相機歸零，偵測迴圈更新。
  const [cornerCount, setCornerCount] = useState(0);
  const [frameSize, setFrameSize] = useState<{ width: number; height: number } | null>(null);
  const frameSizeRef = useRef<{ width: number; height: number } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  // AR 模式小窗 3D 預覽：可開關，開啟時另建一顆 Orbit 場景（全幅 AR 疊合保留）。
  const [previewOpen, setPreviewOpen] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [videoDevices, setVideoDevices] = useState<camera.VideoDeviceInfo[]>([]);
  const [selectedDevice, setSelectedDevice] = useState<string | null>(null);
  const [videoSize, setVideoSize] = useState<{ width: number; height: number } | null>(null);
  const [arWaiting, setArWaiting] = useState(false);
  const [lastDetection, setLastDetection] = useState<DetectedTile[]>([]);
  const [undoStack, setUndoStack] = useState<GameState[]>([]);
  // null＝尚未偵測（SSR／首次載入），false＝2D 降級，true＝3D 主視角。
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [animation, setAnimation] = useState<"dice" | "walk" | null>(null);
  // 場景動作落定訊號：跳過／手動選格時遞增，Board3D 收到後讓骰子與代表物直接到位。
  const [motionSnapSeq, setMotionSnapSeq] = useState(0);
  // 畫質偏好（自動／高／中／低）與遊戲存檔分離存放；auto 交由場景依裝置能力選級。
  const [qualityPreference, setQualityPreference] = useState(() => storage.loadQualityPreference());
  const [walkView, setWalkView] = useState<{ tile: number; lit: number[] } | null>(null);
  // 事件紀錄與小地圖都預設收起，需要時再從舞台邊角展開，把中央留給棋盤。
  const [logOpen, setLogOpen] = useState(false);
  // 建立鏡頭只在整頁第一次進舞台時播放；切到相機 AR 再回來不重播。
  const [introPlayed, setIntroPlayed] = useState(false);
  const [focusRequest, setFocusRequest] = useState<{ index: number; key: number } | null>(null);
  const focusSeq = useRef(0);
  const animationRef = useRef<{ expected: number; path: number[]; index: number; timer: ReturnType<typeof setTimeout> | null } | null>(null);
  const lastDetectionRef = useRef<DetectedTile[]>([]);
  const cornersRef = useRef<number[][]>([]);
  const [fx, setFx] = useState<{ icon: string; label: string } | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const arSceneRef = useRef<ReturnType<typeof createArScene> | null>(null);
  // AR 錨定場景（Board3D 內的 board-scene）：相機開啟時與 video 疊合，姿態由四角點驅動。
  const boardSceneRef = useRef<{ boardSpace: import("./Board3D").BoardSceneHandle["boardSpace"]; setArMode: (e: boolean) => void; setArPose: (p: [number, number, number], look: [number, number, number], rotation: { r1: [number, number, number]; r2: [number, number, number]; r3: [number, number, number] }, opts?: { focalPx?: number; videoWidth?: number; videoHeight?: number; principalPoint?: [number, number]; canvasWidth?: number; canvasHeight?: number }) => void } | null>(null);
  const arPoseRef = useRef<ReturnType<typeof estimateArPose>>(null);
  const rafRef = useRef(0);
  const fxTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const generation = useRef(0);
  const settingsRef = useRef<HTMLDivElement>(null);
  const settingsButtonRef = useRef<HTMLButtonElement>(null);
  const cameraOnRef = useRef(false);
  const blackShownRef = useRef(false);
  const lastSeenRef = useRef(0);
  const stateRef = useRef<GameState | null>(null);
  const undoRef = useRef<GameState[]>([]);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // 齒輪設定選單：點擊外部或按 Esc 收起，Esc 歸還焦點到觸發按鈕。
  useEffect(() => {
    if (!settingsOpen) return;
    const closeOnOutside = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (target && settingsRef.current?.contains(target)) return;
      setSettingsOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setSettingsOpen(false);
      settingsButtonRef.current?.focus();
    };
    document.addEventListener("mousedown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [settingsOpen]);

  useEffect(() => () => {
    if (animationRef.current?.timer) clearTimeout(animationRef.current.timer);
  }, []);

  const cleanupDetection = useCallback(() => {
    generation.current += 1;
    cameraOnRef.current = false;
    lastSeenRef.current = 0;
    setArWaiting(false);
    camera.stop(videoRef.current);
    camera.releaseDetection();
    cornersRef.current = [];
    setCvSummary("");
    setCornerCount(0);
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
      setCvStatus("此裝置無法顯示立體指示，仍可用滑鼠或方向鍵完成遊戲。");
      return null;
    }
    const box = canvasRef.current?.getBoundingClientRect();
    const scene = createArScene(canvasRef.current, {
      width: box?.width || 320,
      height: box?.height || 180,
      reducedMotion: prefersReducedMotion(),
      // low 品質關閉全息退回光環徽章（工單 14 效能降級）。
      hologram: qualityPreference !== "low",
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
  }, [qualityPreference]);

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
    // AR 模式（相機或示範模式）：擲骰動畫照常播放（骰子翻滾+落定），
    // 但不自動走路：不啟動 walk 階段，必須等玩家手動把實體代表物
    // 移到落點（辨識穩定或按「手動確認」）才套用移動並放出題目／卡片。
    if (cameraOnRef.current || fakeCvEnabled()) {
      setAnimation("dice");
      // 骰子動畫結束後清掉限定，避免手動確認被 animating 擋下。
      animationRef.current.timer = setTimeout(() => {
        if (animationRef.current) {
          animationRef.current = null;
          setAnimation(null);
        }
      }, config.diceRollMs);
      return;
    }
    if (prefersReducedMotion()) {
      finishMove();
      return;
    }
    setAnimation("dice");
    animationRef.current.timer = setTimeout(startWalk, config.diceRollMs);
  }

  function skipAnimation() {
    // AR 模式不演走路動畫，也沒有可跳過的動畫：此時只能手動移動，切勿以跳過代勞。
    if (cameraOnRef.current || fakeCvEnabled()) return;
    setMotionSnapSeq((seq) => seq + 1);
    finishMove();
  }

  // 撤回＝還原上一筆快照；動畫或特效播放中由 undoStatus 擋下，不顯示動畫提示。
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
    // 還原走與一般轉移相同的套用路徑，但不推入快照（否則撤回會原地打轉）。
    advance(restored, { snapshot: false });
  }

  // 相機中途被拔／串流中斷（工單 16）：明確提示並退回手動操作，不假裝仍在辨識。
  useEffect(() => {
    camera.onTrackEnded(() => {
      if (!cameraOnRef.current) return;
      cameraOnRef.current = false;
      setCameraOn(false);
      setCvStatus("相機已中斷，請重新開啟，或改用滑鼠／方向鍵完成遊戲。");
    });
    return () => camera.onTrackEnded(null);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const resize = () => {
      const box = canvas?.getBoundingClientRect();
      if (!box || box.width <= 0 || box.height <= 0) return;
      arSceneRef.current?.resize(box.width, box.height);
      setFrameSize({ width: box.width, height: box.height });
      frameSizeRef.current = { width: box.width, height: box.height };
    };
    const observer = typeof ResizeObserver === "function" && canvas ? new ResizeObserver(resize) : null;
    if (canvas) observer?.observe(canvas);
    window.addEventListener("resize", resize);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", resize);
    };
  }, []);

  // 測試接縫：?fakeCv=1 用骰子落點代替真實辨識；?fakeCvTile=<n> 刻意回傳錯誤落點，
  // 供 E2E 驗證「落點不一致時忽略、可手動確認覆蓋」。不依賴 effect，事件發生時直接讀 URL。
  function fakeCvEnabled() {
    if (typeof window === "undefined") return false;
    const params = new URLSearchParams(window.location.search);
    return params.get("fakeCv") === "1" || params.has("fakeCvTile");
  }

  useEffect(() => {
    // 離開頁面（含 bfcache）一定停掉鏡頭；返回時維持關閉，避免顯示凍結畫面。
    const onPageHide = () => {
      cleanupDetection();
      setCameraOn(false);
    };
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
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

  // 每 100ms 分析一幀；只回事件資料，真正的轉移仍走 flow/core。
  // 相機開著就持續更新疊合（回合提示、GPU 牌），只有 MOVING 階段才承認移動。
  async function runDetection() {
    const gen = ++generation.current;
    const blackDetector = createBlackFrameDetector();
    try {
      const cv = fakeCvEnabled() ? null : await camera.loadOpenCV();
      while (gen === generation.current && cameraOnRef.current) {
        const currentState = stateRef.current;
        if (!currentState) {
          await new Promise((resolve) => setTimeout(resolve, 100));
          continue;
        }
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
          // 示範模式每一幀都視為穩定，讓「手動確認」能覆蓋不一致的落點（E2E 用）。
          setDetection(tiles);
        } else {
          if (!camera.isRunning()) {
            setCvStatus("相機已中斷，請重新開啟，或改用滑鼠、方向鍵完成遊戲。");
            setArWaiting(true);
            break;
          }
          const result = camera.detectBoard(videoRef.current, cv, vision);
          // 全黑診斷（工單 16）：持續約 2.5 秒黑幀時中文指引，恢復後自動清除，不清空遊戲。
          const luminance = camera.sampleFrameLuminance(videoRef.current);
          const blackState = luminance ? blackDetector.sample(nowMs(), luminance) : "ok";
          if (blackState === "black" && !blackShownRef.current) {
            blackShownRef.current = true;
            setCvStatus("畫面持續全黑：請確認鏡頭蓋已取下、USB 線連接正常，或更換上方相機；仍可改用滑鼠／方向鍵完成遊戲。");
          } else if (blackState === "ok" && blackShownRef.current) {
            blackShownRef.current = false;
            setCvStatus("");
          }
          if (videoRef.current?.videoWidth) {
            setVideoSize({ width: videoRef.current.videoWidth, height: videoRef.current.videoHeight });
          }
          setCornerCount(result?.corners.length ?? 0);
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
            lastSeenRef.current = nowMs();
            setArWaiting(false);
          } else if (trackingLost(nowMs(), lastSeenRef.current)) {
            setArWaiting(true);
          }
          // 四角定位成功就先更新疊合（錨定 3D 場景在實體棋盤上）；代表物穩定後才承認移動。
          // 開發驗證：?arDemo=1 時以合成四角注入姿態（假相機無棋盤可偵測），正式遊玩不走此路徑。
          const arDemo = new URLSearchParams(window.location.search).has("arDemo");
          const vw = videoRef.current?.videoWidth || 1280;
          const vh = videoRef.current?.videoHeight || 720;
          const fw = frameSizeRef.current?.width ?? vw;
          const fh = frameSizeRef.current?.height ?? vh;
          const effectiveCorners = arDemo
            ? [
                // 物理斜拍合成四角（three 垂直 FOV 42° 前向投影驗證後還原正確姿態）。
                [vw * 0.272, vh * 0.1],
                [vw * 0.728, vh * 0.1],
                [vw * 0.752, vh * 0.943],
                [vw * 0.248, vh * 0.943],
              ]
            : result?.corners;
          if (effectiveCorners && effectiveCorners.length >= 4) {
            cornersRef.current = effectiveCorners;
            updateAr({ corners: effectiveCorners, tiles: result?.tiles ?? [] });
            // AR 姿態：四角影像點 → 相機在棋盤座標系的位置，驅動 Board3D 錨定渲染（俯拍對齊實拍）。
            // 棋盤座標單位 → 世界單位：vision 格網 780 單位（110..890）對應世界寬 extent*2，中心 (495,495)。
            const pose = estimateArPose(effectiveCorners, vision.cornerReference, {
              // 焦距由單應自解；principalPoint 必須是影片像素中心（corners 是影片像素座標），
              // 用畫布中心會引入垂直偏（實測約 63px）。
              principalPoint: [vw / 2, vh / 2],
            });
            if (pose && isPoseUsable(pose)) {
              arPoseRef.current = pose;
              const scene = boardSceneRef.current;
              const space = scene?.boardSpace;
              if (scene && space) {
                const world = poseToWorld(pose, {
                  stride: space.tileSize + space.gap,
                  cellSpan: vision.cell,
                });
                scene.setArPose(world.position, world.lookAt, pose.rotation, {
                  focalPx: pose.focalPx ?? undefined,
                  videoWidth: vw,
                  videoHeight: vh,
                  principalPoint: [vw / 2, vh / 2],
                  canvasWidth: fw,
                  canvasHeight: fh,
                });
              }
            }
          }
          if (result?.stable) setDetection(result.tiles);
          tiles = result?.tiles;
        }
        const move = currentState.phase === PHASE.MOVING
          ? (tiles ?? []).find((tile) => isMoveForCurrentPlayer(currentState, tile.id, tile.tile, vision))
          : undefined;
        if (move) {
          if (!isDiceMatch(currentState, move.tile, ctx)) {
            setCvStatus(`辨識到格位 ${move.tile}，與骰子落點不符，已忽略；請手動選格。`);
          } else {
            setCvStatus("");
            cancelAnimation();
            advance(applyDetectedMove(currentState, move.tile, ctx, { requireDiceMatch: true }));
          }
        }
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    } catch {
      if (gen === generation.current) {
        setCvStatus("無法使用相機辨識，請改用滑鼠或方向鍵完成遊戲。");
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
      setVideoDevices(await camera.listVideoDevices());
      setSelectedDevice(camera.selectedCameraDevice());
      cameraOnRef.current = true;
      lastSeenRef.current = nowMs();
      setArWaiting(false);
      setCameraOn(true);
      setCvStatus(fakeCvEnabled()
        ? (new URLSearchParams(window.location.search).has("fakeCvTile")
            ? "示範模式：已指定覆蓋落點，請用「手動確認」套用。"
            : "示範模式：以骰子落點自動移動。")
        : "");
      void runDetection();
    } catch (error) {
      const code = (error as { code?: string }).code;
      const name = (error as { name?: string }).name;
      cameraOnRef.current = false;
      setCameraOn(false);
      setCvStatus(
        code === "UNSUPPORTED"
          ? "此瀏覽器不支援相機，請改用滑鼠或方向鍵完成遊戲。"
          : name === "NotFoundError" || name === "DevicesNotFoundError"
            ? "找不到可用的相機，請改用滑鼠或方向鍵完成遊戲。"
            : name === "NotAllowedError" || name === "SecurityError"
              ? "相機權限被拒絕，請允許權限或改用滑鼠、方向鍵完成遊戲。"
              : "無法開啟相機，請改用滑鼠或方向鍵完成遊戲。"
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
  }

  function manualMove(index: number) {
    if (!state || state.phase !== PHASE.MOVING) return;
    // 手動選格即視為跳過動畫，仍走同一條核心移動路徑；場景同步落定。
    if (animationRef.current) setMotionSnapSeq((seq) => seq + 1);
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
      advance(applyDetectedMove(currentState, move.tile, ctx));
    } else {
      setCvStatus("目前玩家尚未移動，或代表物仍在原格。");
    }
  }

  function answerQuiz({ correct, given, revealed, wager }: QuizAnswer) {
    if (!state || state.phase !== PHASE.QUIZ) return;
    // 共同判定（直接看答案）不播答錯特效，也不扣分；由核心負責不計分結算。
    if (!revealed) triggerEffect(correct ? "quizCorrect" : "quizWrong");
    // 加碼只是本次結算參數，不進存檔；直接看答案由面板以 wager=false 送出。
    advance(resolveQuiz(state, { given, config, revealed, wager }));
  }

  // 開啟影片提示即折半獎勵：寫入 pending.hintUsed 並立刻存檔，重新整理不能重置；
  // 不推入撤回快照，避免先看提示再撤回取得完整獎勵。
  function markQuizHint() {
    const currentState = stateRef.current;
    if (!currentState || currentState.phase !== PHASE.QUIZ) return;
    const pending = currentState.pending;
    if (!pending || pending.kind !== "quiz" || pending.hintUsed) return;
    advance({ ...currentState, pending: { ...pending, hintUsed: true } }, { snapshot: false });
  }

  function applyCard() {
    if (!state || state.phase !== PHASE.CARD) return;
    triggerEffect("card");
    advance(resolveCard(state, { config }));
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
  const fakeDetection = fakeCvEnabled();
  const forcedDetectionTile = fakeDetection && new URLSearchParams(window.location.search).has("fakeCvTile");
  const cameraMessage = cvStatus
    ? cvStatus
    : fakeDetection
      ? (forcedDetectionTile
          ? "示範模式：已指定覆蓋落點，請用「手動確認」套用。"
          : "示範模式：以骰子落點自動移動。")
      : arWaiting
        ? "等待棋子定位…"
        : "把整個棋盤與四個角落拍進畫面。";
  const cameraSummary = arWaiting ? "" : cvSummary;
  // 取景引導矩形：contain 後影像在畫面中的實際位置（與 ar-render 的 letterbox 公式一致）。
  const guideRect = (() => {
    const vw = videoSize?.width || 1280;
    const vh = videoSize?.height || 1040;
    const fw = frameSize?.width ?? vw;
    const fh = frameSize?.height ?? vh;
    const scale = Math.min(fw / vw, fh / vh);
    const dw = vw * scale;
    const dh = vh * scale;
    return {
      left: `${(fw - dw) / 2}px`, top: `${(fh - dh) / 2}px`,
      right: "auto", bottom: "auto", width: `${dw}px`, height: `${dh}px`,
    };
  })();
  const cornerTotal = vision.cornerIds.length;
  const canConfirmMove = state?.phase === PHASE.MOVING && lastDetection.length > 0 && animation === null;
  const rollReason = !state || animation !== null ? "" :
    skipped ? "本回合暫停，請按「跳過本回合」換手。" :
    state.phase === PHASE.MOVING ? "代表物尚未走到骰子落點。" :
    state.phase === PHASE.QUIZ ? "請先完成題目。" :
    state.phase === PHASE.CARD ? "請先套用卡片效果。" :
    state.phase === PHASE.OVER ? "遊戲已結束。" : "";
  const confirmReason = !state || animation !== null ? "" :
    state.phase !== PHASE.MOVING ? "" :
    lastDetection.length === 0 ? "尚未辨識到代表物；請直接點棋盤格位。" : "";
  const nextStep = !state ? "" :
    skipped ? "跳過本回合" :
    state.phase === PHASE.WAIT_ROLL ? "擲骰" :
    state.phase === PHASE.MOVING
      ? (animation ? "觀看代表物移動（可跳過）" : cameraOn ? "把代表物放上骰子落點" : "點棋盤上的骰子落點")
      : state.phase === PHASE.QUIZ ? "回答題目"
        : state.phase === PHASE.CARD ? "套用卡片效果"
            : state.phase === PHASE.OVER ? "遊戲結束" : "";
  const hintLine = !state || !current ? "" :
    skipped ? `${current.name} 暫停一回合，請點「跳過本回合」換手` :
    state.phase === PHASE.MOVING
      ? (animation
          ? ""
          : cameraOn
            ? `${current.name}：請把代表物放到骰子落點，或按「手動確認」`
            : `${current.name}：請點棋盤上的骰子落點`)
      :
    state.phase === PHASE.OVER ? "遊戲結束" : "";

  if (!state || !current) {
    return <main className="next-shell"><p>載入中…</p></main>;
  }

  return (
    <div className={`app-shell${cameraOn ? " ar-mode" : ""}`}>
      <header className="topbar">
        <h1>大富翁 <span className="accent">AI 通識教育</span></h1>
        <div className="settings-menu" ref={settingsRef}>
          <button
            ref={settingsButtonRef}
            className="btn ghost settings-toggle"
            type="button"
            aria-label="設定"
            aria-expanded={settingsOpen}
            aria-controls="settings-panel"
            onClick={() => setSettingsOpen((open) => !open)}
          >
            <span className="settings-icon" aria-hidden="true">⚙️</span> 設定
          </button>
          {settingsOpen && (
            <div className="settings-panel" id="settings-panel" role="group" aria-label="遊戲設定">
              <Link className="btn ghost settings-link" href="/print" onClick={() => setSettingsOpen(false)}>
                列印素材
              </Link>
              <div className="settings-divider" aria-hidden="true" />
              <label className="settings-field">
                人數
                <select
                  aria-label="玩家人數"
                  value={state.players.length}
                  onChange={(event) => {
                    const n = Number(event.target.value);
                    setPlayerCount(n);
                    storage.clear();
                    cancelAnimation();
                    setOverOpen(false);
                    setCvStatus("");
                    setSettingsOpen(false);
                    advance(freshGame(n), { reset: true });
                  }}
                >
                  {Array.from({ length: config.playersMax - config.playersMin + 1 }, (_, i) => config.playersMin + i).map((n) => (
                    <option key={n} value={n}>{n} 人</option>
                  ))}
                </select>
              </label>
              <label className="settings-field">
                畫質
                <select
                  aria-label="畫質"
                  value={qualityPreference}
                  onChange={(event) => {
                    const preference: QualityPreference =
                      event.target.value === "auto" ? "auto" : parseQualityTier(event.target.value) ?? "auto";
                    setQualityPreference(preference);
                    storage.saveQualityPreference(preference);
                    setSettingsOpen(false);
                  }}
                >
                  <option value="auto">自動</option>
                  <option value="high">高</option>
                  <option value="medium">中</option>
                  <option value="low">低</option>
                </select>
              </label>
              <div className="settings-divider" aria-hidden="true" />
              <button
                className="btn"
                type="button"
                onClick={() => {
                  setSettingsOpen(false);
                  startNewGame();
                }}
              >
                新遊戲
              </button>
              <button
                className="btn ghost"
                type="button"
                onClick={() => {
                  setSettingsOpen(false);
                  clearSave();
                }}
              >
                清除存檔
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="game">
        <section className="stage" aria-label="棋盤舞台">
          <CameraStage
            active={cameraOn}
            videoRef={videoRef}
            canvasRef={canvasRef}
            message={cameraMessage}
            summary={cameraSummary}
            lost={arWaiting}
            devices={videoDevices}
            deviceId={selectedDevice}
            onDeviceChange={(id) => {
              setSelectedDevice(id);
              blackShownRef.current = false;
              void camera.switchCamera(videoRef.current!, id)
                .then(async () => {
                  setCvStatus("");
                  setVideoDevices(await camera.listVideoDevices());
                  // 切換期間舊迴圈可能已因 !isRunning 退出：重新啟動偵測（generation 守衛不重複）。
                  void runDetection();
                })
                .catch(() => {
                  cameraOnRef.current = false;
                  setCameraOn(false);
                  setCvStatus("無法切換相機，請重新開啟相機，或改用滑鼠／方向鍵完成遊戲。");
                });
            }}
            guide={cameraOn ? {
              text: cornerCount < cornerTotal
                ? `請把棋盤四角對準取景框（${cornerCount}/${cornerTotal}）`
                : "定位完成",
              done: cornerCount >= cornerTotal,
              style: guideRect,
            } : undefined}
          />
          {!cameraOn && webgl === null && (
            <div className="board-loading-panel" role="status">載入棋盤中…</div>
          )}
          {cameraOn && webgl === true && (
            <>
              <div className="board-stage ar-board-stage" aria-hidden="true">
                {/* AR 疊合：相機畫面是現實底圖，這層 3D 錨定在實體棋盤上（姿態由四角點驅動）。 */}
                <Board3D
                  ref={boardSceneRef}
                  board={board}
                  players={state.players}
                  turnIndex={state.turnIndex}
                  walkTile={walkView?.tile ?? null}
                  litTiles={walkView?.lit ?? undefined}
                  dice={{ value: state.dice, rolling: animation === "dice" }}
                  snapSignal={motionSnapSeq}
                  quality={qualityPreference === "auto" ? undefined : qualityPreference}
                  followIndex={null}
                  focusRequest={null}
                  enabled={false}
                  playIntro={false}
                  arAnchored
                  onSelect={() => {}}
                />
              </div>
              {/* AR 小窗預覽：一般 Orbit 3D 棋盤，可自由旋轉與點格（與全幅疊合並存）。 */}
              {previewOpen && (
                <div className="ar-preview-window" id="ar-preview" aria-label="3D 棋盤小窗，可拖曳旋轉、點格移動">
                  <Board3D
                    board={board}
                    players={state.players}
                    turnIndex={state.turnIndex}
                    walkTile={walkView?.tile ?? null}
                    litTiles={walkView?.lit ?? undefined}
                    dice={{ value: state.dice, rolling: animation === "dice" }}
                    snapSignal={motionSnapSeq}
                    quality={qualityPreference === "auto" ? undefined : qualityPreference}
                    followIndex={animation === "dice" ? current.position : walkView?.tile ?? null}
                    focusRequest={focusRequest}
                    enabled={state.phase === PHASE.MOVING}
                    playIntro={false}
                    onSelect={manualMove}
                  />
                </div>
              )}
            </>
          )}
          {!cameraOn && webgl === true && (
            <>
              <div className="board-stage">
                <Board3D
                  board={board}
                  players={state.players}
                  turnIndex={state.turnIndex}
                  walkTile={walkView?.tile ?? null}
                  litTiles={walkView?.lit ?? undefined}
                  dice={{ value: state.dice, rolling: animation === "dice" }}
                  snapSignal={motionSnapSeq}
                  quality={qualityPreference === "auto" ? undefined : qualityPreference}
                  followIndex={animation === "dice" ? current.position : walkView?.tile ?? null}
                  focusRequest={focusRequest}
                  enabled={state.phase === PHASE.MOVING}
                  playIntro={!introPlayed}
                  onIntroEnd={() => setIntroPlayed(true)}
                  onSelect={manualMove}
                  onReady={handleBoardReady}
                />
              </div>
              <TileNav board={board} enabled={state.phase === PHASE.MOVING} onSelect={manualMove} />
            </>
          )}
          {!cameraOn && webgl === false && (
            <>
              <p className="fallback-note" role="status">2D 模式：此瀏覽器不支援 WebGL，所有規則與操作不受影響。</p>
              <div className="board-stage">
                <BoardView
                  board={board}
                  questionReward={config.questionReward}
                  players={state.players}
                  enabled={state.phase === PHASE.MOVING}
                  onSelect={manualMove}
                />
              </div>
            </>
          )}
        </section>

        <section className="hud" aria-label="回合資訊">
          <div className="turn-banner" role="status" aria-live="polite">
            <span className="turn-seq">第 {state.turnSeq + 1} 回合</span>
            <strong className="turn-player">{current.name} 的回合</strong>
            <span className="turn-next">下一步：{nextStep}</span>
          </div>
          <PlayerList
            players={state.players}
            turnIndex={state.turnIndex}
            active={state.phase !== PHASE.OVER}
            board={board}
            bank={state.bank}
            gpuTotal={config.gpuTotal}
            showDetails={showDetails}
            onToggleDetails={() => setShowDetails((open) => !open)}
          />
        </section>

        <div className={`game-body${logOpen ? " log-open" : ""}`}>
          {logOpen && (
            <aside className="log-panel" id="event-log" aria-label="事件紀錄面板">
              <div className="log-head">
                <h2>事件紀錄</h2>
                <button
                  className="btn ghost"
                  type="button"
                  aria-label="收起事件紀錄"
                  aria-expanded="true"
                  aria-controls="event-log"
                  onClick={() => setLogOpen(false)}
                >
                  收起
                </button>
              </div>
              {state.log.length === 0 ? (
                <p className="log-empty">還沒有事件，擲骰開始這一局。</p>
              ) : (
                <ol className="log">
                  {[...state.log].reverse().slice(0, 30).map((entry, index) => <li key={index}>{entry}</li>)}
                </ol>
              )}
              {cameraOn && (mapOpen ? (
                <Minimap
                  board={board}
                  players={state.players}
                  turnIndex={state.turnIndex}
                  moveTarget={state.phase === PHASE.MOVING ? expectedTile(state, state.boardSize) : null}
                  onInspect={(index) => setFocusRequest({ index, key: ++focusSeq.current })}
                  onMove={manualMove}
                  onClose={() => setMapOpen(false)}
                />
              ) : (
                <button
                  className="btn ghost map-toggle"
                  type="button"
                  aria-expanded="false"
                  aria-controls="board-minimap"
                  onClick={() => setMapOpen(true)}
                >
                  展開小地圖
                </button>
              ))}
            </aside>
          )}

          {!logOpen && (
            <div className="board-tools">
              <button
                className="btn ghost log-toggle"
                type="button"
                aria-expanded="false"
                aria-controls="event-log"
                onClick={() => setLogOpen(true)}
              >
                展開事件紀錄
              </button>
              {cameraOn && (
                <button
                  className="btn ghost preview-toggle"
                  type="button"
                  aria-pressed={previewOpen}
                  aria-controls="ar-preview"
                  onClick={() => setPreviewOpen((open) => !open)}
                >
                  {previewOpen ? "關閉 3D 小窗" : "3D 小窗"}
                </button>
              )}
            </div>
          )}
          {state.banner && <div className="banner" role="status" aria-live="polite">{state.banner}</div>}
          <DiceRow
            canRoll={canRoll(state) && animation === null}
            rollReason={rollReason}
            moving={state.phase === PHASE.MOVING}
            animating={animation !== null}
            showSkip={!cameraOn}
            dice={state.dice}
            hint={hintLine}
            cvStatus={cameraOn ? "" : cvStatus}
            canUndo={undoAvailability.canUndo}
            undoReason={undoAvailability.reason}
            canConfirm={canConfirmMove}
            confirmReason={confirmReason}
            cameraOn={cameraOn}
            onRoll={doRoll}
            onConfirm={manualConfirm}
            onUndo={undoLastStep}
            onSkip={skipAnimation}
            onCamera={() => void toggleCamera()}
          />
          {!cameraOn && (mapOpen ? (
            <Minimap
              board={board}
              players={state.players}
              turnIndex={state.turnIndex}
              moveTarget={state.phase === PHASE.MOVING ? expectedTile(state, state.boardSize) : null}
              onInspect={(index) => setFocusRequest({ index, key: ++focusSeq.current })}
              onMove={manualMove}
              onClose={() => setMapOpen(false)}
            />
          ) : (
            <div className="map-tools">
              <button
                className="btn ghost map-toggle"
                type="button"
                aria-expanded="false"
                aria-controls="board-minimap"
                onClick={() => setMapOpen(true)}
              >
                展開小地圖
              </button>
            </div>
          ))}
          {skipped && (
            <div className="skip-row">
              <button className="btn primary" type="button" onClick={skipTurn}>跳過本回合</button>
            </div>
          )}
          {fx && (
            <div className="fx-toast">
              <p className="fx-label" role="status" aria-live="polite">{fx.icon} {fx.label}</p>
              <button className="btn ghost" type="button" onClick={skipEffect}>跳過特效</button>
            </div>
          )}
        </div>
      </main>

      {pending?.kind === "quiz" && (
        <QuizPanel
          key={pending.question.id}
          pending={pending}
          reward={quizReward(pending.question, config)}
          wrongPenalty={config.wrongPenalty}
          wagerMultiplier={config.wagerMultiplier}
          onAnswer={answerQuiz}
          onHintUsed={markQuizHint}
        />
      )}
      {pending?.kind === "card" && (
        <CardPanel
          card={pending.card}
          deck={pending.deck}
          onApply={applyCard}
        />
      )}
      {state.phase === PHASE.OVER && overOpen && (
        <GameOverPanel state={state} questions={questions.questions} onClose={() => setOverOpen(false)} />
      )}
    </div>
  );
}
