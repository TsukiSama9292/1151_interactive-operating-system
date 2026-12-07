import { loadAll } from "./data.js";
import * as storage from "./storage.js";
import * as ar from "./ar.js";
import { applyDetectedMove, isMoveForCurrentPlayer, isDiceMatch } from "./flow.js";
import { createArScene, isWebGLAvailable, prefersReducedMotion } from "./ar-scene.js";
import { effectSpec } from "./ar-content.js";
import {
  PHASE, createGame, canRoll, rollDice,
  resolveQuiz, resolveCard, resolveStation, useHint, attachBoard, rankPlayers,
} from "./core.js";

let ctx = null;   // { config, board, questions, cards, vision }
let state = null;
let detecting = false;
let detectGen = 0;
let lastDetection = null;
let lastCvText = "";
let arScene = null;
let lastCorners = null;
let rafStarted = false;

function cameraBox() {
  const wrap = document.querySelector(".cam-wrap");
  const box = wrap?.getBoundingClientRect();
  return { width: box?.width || 320, height: box?.height || 180 };
}

function ensureArScene() {
  if (arScene) return;
  if (!isWebGLAvailable()) {
    setCvStatus("WebGL 不可用：已停用 3D 疊合，棋盤操作不受影響。");
    return;
  }
  const { width, height } = cameraBox();
  try {
    arScene = createArScene($("ar-canvas"), { width, height, reducedMotion: prefersReducedMotion() });
  } catch (e) {
    setCvStatus(`3D 疊合初始化失敗（${e.message}），可繼續用手動選格。`);
  }
  if (arScene && !rafStarted) {
    rafStarted = true;
    requestAnimationFrame(animateAr);
  }
}

function updateAr(result) {
  if (!result?.corners || result.corners.length < 4) return;
  lastCorners = result.corners;
  try {
    ensureArScene();
    if (!arScene) return;
    const video = $("cam");
    const box = cameraBox();
    arScene.update(lastCorners, result.tiles ?? [], ctx.vision, {
      srcWidth: video.videoWidth || ctx.board.tiles.length * 50,
      srcHeight: video.videoHeight || ctx.board.tiles.length * 50,
      width: box.width,
      height: box.height,
    }, {
      board: ctx.board,
      players: state.players.map((p, i) => ({ id: ctx.vision.playerIds[i], stations: p.stations })),
    });
  } catch (e) {
    setCvStatus(`3D 疊合失敗（${e.message}），可繼續用手動選格。`);
  }
}

function clearAr() {
  lastCorners = null;
  hideEffectUi();
  arScene?.skipEffect();
  arScene?.update([], [], ctx.vision);
}

let fxTimer = null;

function hideEffectUi() {
  clearTimeout(fxTimer);
  $("fx-label").hidden = true;
  $("fx-skip").hidden = true;
}

function triggerEffect(kind) {
  const spec = effectSpec(kind, { reducedMotion: prefersReducedMotion() });
  $("fx-label").textContent = `${spec.icon} ${spec.label}`;
  $("fx-label").hidden = false;
  $("fx-skip").hidden = false;
  clearTimeout(fxTimer);
  fxTimer = setTimeout(hideEffectUi, spec.duration);
  if (!arScene) return;
  arScene.effect(spec);
  arScene.render();
}

// 狀態變更後讓 3D 標記跟著棋子走（使用核心狀態的位置）。
function updateArFromState() {
  if (!arScene || !lastCorners) return;
  updateAr({
    corners: lastCorners,
    tiles: state.players.map((p, i) => ({ id: ctx.vision.playerIds[i], tile: p.position })),
  });
}

function animateAr() {
  if (!arScene) { rafStarted = false; return; } // 無 AR 時不空轉
  arScene.setReducedMotion(prefersReducedMotion());
  arScene.render();
  requestAnimationFrame(animateAr);
}
// 開發用測試接縫：?fakeCv=1 以固定辨識結果驗證整合流程，不必載入 11MB  OpenCV.js。
const fakeCv = new URLSearchParams(location.search).get("fakeCv") === "1";

const $ = (id) => document.getElementById(id);

function setCvStatus(text) {
  if (text === lastCvText) return; // 避免 aria-live 每 100ms 重複朗讀
  lastCvText = text;
  $("cv-status").textContent = text;
}

// ---------- 棋盤 ----------

function ringCell(i) {
  if (i <= 6) return { row: 6, col: i };
  if (i <= 12) return { row: 6 - (i - 6), col: 6 };
  if (i <= 18) return { row: 0, col: 6 - (i - 12) };
  return { row: i - 18, col: 0 };
}

function renderBoard() {
  const el = $("board");
  el.style.gridTemplateColumns = "repeat(7, 1fr)";
  el.innerHTML = "";
  const byCell = new Map(ctx.board.tiles.map((t) => [`${ringCell(t.index).row}-${ringCell(t.index).col}`, t]));

  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 7; c++) {
      const tile = byCell.get(`${r}-${c}`);
      const cell = document.createElement("div");
      if (!tile) {
        cell.className = "cell center";
        cell.innerHTML = `<div class="center-mark">AI<br>通識</div>`;
      } else {
        cell.className = `cell tile tile-${tile.type}`;
        cell.dataset.index = tile.index;
        cell.tabIndex = 0;
        cell.setAttribute("role", "button");
        cell.setAttribute("aria-label", `移動到${tile.name}，格位 ${tile.index}`);
        cell.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            manualMove(tile.index);
          } else if (e.key.startsWith("Arrow")) {
            e.preventDefault();
            const delta = { ArrowRight: 1, ArrowDown: 7, ArrowLeft: -1, ArrowUp: -7 }[e.key];
            const size = ctx.board.tiles.length;
            const next = ctx.board.tiles[(tile.index + delta + size) % size].index;
            document.querySelector(`[data-index="${next}"]`)?.focus();
          }
        });
        const price = tile.price ? `<span class="sub">${tile.price} GPU</span>` : "";
        cell.innerHTML = `<span class="label">${tile.name}</span>${price}`;
        const owner = state.players.find((p) => p.stations.includes(tile.index));
        if (owner) cell.classList.add("owned", `owned-${owner.id}`);
        const here = state.players.filter((p) => p.position === tile.index);
        if (here.length) {
          const tokens = document.createElement("div");
          tokens.className = "tokens";
          for (const p of here) {
            const t = document.createElement("span");
            t.className = `token token-${p.id}`;
            t.textContent = p.name.slice(0, 1);
            t.title = p.name;
            tokens.appendChild(t);
          }
          cell.appendChild(tokens);
        }
        // 手動選格：攝影機不可用時的 fallback（僅移動階段可用）
        cell.addEventListener("click", () => manualMove(tile.index));
      }
      el.appendChild(cell);
    }
  }
}

function manualMove(tileIndex) {
  if (!state || state.phase !== PHASE.MOVING) return;
  const next = applyDetectedMove(state, tileIndex, ctx);
  if (next === state) return; // 同格：無操作，保留 CV 迴圈
  stopDetection();
  advanceFlow(next);
}

// 手動確認：用最近一幀 CV 結果覆蓋判斷（還沒穩定也可以確認）。
function manualConfirm() {
  if (!state || state.phase !== PHASE.MOVING || !lastDetection) {
    setCvStatus("尚未辨識到棋子，請直接點棋盤格位或用方向鍵選格。");
    if (state) {
      document.querySelector('[data-index="' + state.players[state.turnIndex].position + '"]')?.focus();
    }
    return;
  }
  const move = lastDetection.find((t) =>
    isMoveForCurrentPlayer(state, t.id, t.tile, ctx.vision)
  );
  if (move) manualMove(move.tile);
  else setCvStatus("目前玩家尚未移動，或棋子仍在原格。");
}

// ---------- CV 辨識迴圈（失敗一律降級到手動，不中斷遊戲） ----------

function stopDetection() {
  detecting = false;
  detectGen += 1; // 讓舊迴圈失效，避免與新迴圈並行結算
  lastDetection = null;
  setCvStatus("");
}

function startDetection() {
  if (!state || state.phase !== PHASE.MOVING) return;
  if (detecting) return;
  if (!fakeCv && !ar.isRunning()) {
    setCvStatus("攝影機未啟動：點棋盤格位即可手動移動，或按「啟動辨識」。");
    return;
  }
  detecting = true;
  const gen = ++detectGen;
  (async () => {
    try {
      const cv = fakeCv ? null : await ar.loadOpenCV();
      while (detecting && gen === detectGen && state?.phase === PHASE.MOVING) {
        let result;
        if (fakeCv) {
          // 測試接縫：以骰子點數當作棋子已移動到的格位
          const p = state.players[state.turnIndex];
          result = {
            tiles: [{ id: ctx.vision.playerIds[state.turnIndex], tile: (p.position + state.dice) % ctx.board.tiles.length }],
            corners: ctx.vision.cornerReference,
            stable: true,
          };
        } else {
          const video = $("cam");
          result = ar.isRunning() && video.readyState >= 2
            ? ar.detectBoard(video, cv, ctx.vision)
            : null;
        }
        if (result?.tiles?.length) {
          if (result.stable) {
            lastDetection = result.tiles;
            updateAr(result);
          }
          const move = result.tiles.find((t) =>
            isMoveForCurrentPlayer(state, t.id, t.tile, ctx.vision)
          );
          if (move) {
            if (!isDiceMatch(state, move.tile, ctx)) {
              setCvStatus(`辨識到格位 ${move.tile}，與骰子落點不符，已忽略；請手動選格。`);
              await new Promise((r) => setTimeout(r, 100));
              continue;
            }
            stopDetection();
            advanceFlow(applyDetectedMove(state, move.tile, ctx, { requireDiceMatch: true }));
            return;
          }
          setCvStatus(`辨識到 ${result.tiles.length} 枚棋子，等待移動…`);
        } else {
          setCvStatus("辨識失敗，可點棋盤格位手動移動。");
        }
        await new Promise((r) => setTimeout(r, 100)); // 約 10fps，避免 busy loop
      }
    } catch (e) {
      if (gen === detectGen) setCvStatus(`辨識不可用（${e.message}），請手動選格。`);
    } finally {
      if (gen === detectGen) detecting = false;
    }
  })();
}

function advanceFlow(s) {
  if (s.phase !== PHASE.MOVING && detecting) stopDetection();
  state = attachBoard(s, ctx.board);
  storage.save(state);
  render();
  updateArFromState();
  if (state.phase === PHASE.QUIZ) openQuiz();
  else if (state.phase === PHASE.CARD) openCard();
  else if (state.phase === PHASE.STATION) openStation();
  else if (state.phase === PHASE.OVER) openOver();
}

function doRoll() {
  if (!state || !canRoll(state)) return;
  ar.resetDetection();
  lastDetection = null;
  state = attachBoard(rollDice(state, ctx.config), ctx.board);
  $("dice").textContent = state.dice;
  // 擲骰後進入 MOVING：等實體棋子移動（CV 或手動）才觸發格位。
  advanceFlow(state);
  startDetection();
}

// ---------- 題目 ----------

function openQuiz() {
  const { question, bonus, fromCard } = state.pending;
  $("quiz-topic").textContent =
    `${levelLabel(question.level)}・${topicLabel(question.topic)}` +
    (bonus ? `・卡片加成 +${bonus.bonus}／−${bonus.penalty}` : "") +
    (fromCard ? `（來自「${fromCard}」）` : "");
  $("quiz-text").textContent = question.text;
  const fb = $("quiz-feedback");
  fb.textContent = "";
  fb.className = "quiz-feedback";
  $("quiz-answer").value = "";
  if (state.pending.hint) {
    $("quiz-hint").hidden = false;
    $("quiz-hint").textContent = state.pending.hint;
  } else {
    $("quiz-hint").hidden = true;
  }
  $("quiz-hint-btn").disabled = state.hintUsed;
  $("quiz-submit").disabled = false;
  $("quiz-submit").textContent = "送出答案";
  $("quiz-reveal").disabled = false;
  $("quiz-modal").hidden = false;
  $("quiz-answer").focus();
}

function normalize(s) {
  return s
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/[，。！？、,.!?"「」]/g, "")
    .replace(/[Ａ-Ｚａ-ｚ０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0));
}

function finishQuiz(correct) {
  $("quiz-modal").hidden = true;
  triggerEffect(correct ? "quizCorrect" : "quizWrong");
  state = resolveQuiz(state, { correct, config: ctx.config });
  advanceFlow(state);
}

function submitQuiz() {
  const { question } = state.pending;
  const given = normalize($("quiz-answer").value);
  if (!given) return;
  const correct = question.answers.some((a) => normalize(a) === given);
  const fb = $("quiz-feedback");

  if (correct) {
    finishQuiz(true);
    return;
  }
  if ($("quiz-submit").dataset.retried) {
    // 第二次仍不對 → 以答錯結算（顯示解析）
    finishQuiz(false);
    return;
  }
  fb.textContent = `還不對，可以再試一次 — ${question.explanation}`;
  fb.classList.add("wrong");
  $("quiz-submit").dataset.retried = "1";
  $("quiz-submit").textContent = "就這樣送出";
}

function revealAnswer() {
  const { question } = state.pending;
  const fb = $("quiz-feedback");
  fb.textContent = `參考答案：${question.answers[0]} — 請其他玩家共同判定後，按「就這樣送出」選擇答對或答錯`;
  fb.classList.add("neutral");
  $("quiz-hint").hidden = false;
  $("quiz-hint").textContent = question.explanation;
}

function doHint() {
  if (state.hintUsed) return;
  state = useHint(state, ctx.config);
  $("quiz-hint").hidden = false;
  $("quiz-hint").textContent = state.pending.hint;
  $("quiz-hint-btn").disabled = true;
  // 提示使獎勵減半：以 pending.bonus 負向調整
  const q = state.pending.question;
  state = {
    ...state,
    pending: { ...state.pending, bonus: { ...(state.pending.bonus ?? { bonus: 0, penalty: 0 }), bonus: -Math.floor(ctx.config.questionReward[String(q.level)] * (1 - ctx.config.hintRewardRatio)) } },
  };
  storage.save(state); // 提示改變獎勵，重整後也必須保留
}

// ---------- 卡片 ----------

function openCard() {
  const { card, deck } = state.pending;
  $("card-deck").textContent = deck === "chance" ? "機會卡" : "命運卡";
  $("card-title").textContent = card.title;
  $("card-meme").textContent = card.meme;
  $("card-knowledge").textContent = card.knowledge;
  $("card-modal").hidden = false;
  $("card-ok").focus();
}

function closeCard() {
  $("card-modal").hidden = true;
  triggerEffect("card");
  state = resolveCard(state, ctx);
  advanceFlow(state);
}

// ---------- 算力站 ----------

function openStation() {
  const { tile, ownerId, canBuy, toll, canPay } = state.pending;
  const p = state.players[state.turnIndex];
  const owner = ownerId ? state.players.find((x) => x.id === ownerId) : null;

  $("station-title").textContent = tile.name;
  if (!owner) {
    $("station-info").textContent = `價格 ${tile.price} GPU（你有 ${p.gpu} GPU）`;
    $("station-buy").hidden = !canBuy;
    $("station-decline").textContent = canBuy ? "放棄" : "現金不足，放棄";
    $("station-decline").hidden = false;
    $("station-pay").hidden = true;
  } else if (owner.id === p.id) {
    $("station-info").textContent = "這是你的算力站，安心通過。";
    $("station-buy").hidden = true;
    $("station-pay").hidden = true;
    $("station-decline").hidden = false;
    $("station-decline").textContent = "繼續";
  } else {
    $("station-info").textContent = `${tile.name} 屬於 ${owner.name}，過路費 ${toll} GPU（你有 ${p.gpu} GPU）`;
    $("station-buy").hidden = true;
    $("station-pay").hidden = !canPay;
    $("station-pay").textContent = p.gpu < toll ? `現金不足（需 ${toll}）` : `支付 ${toll} GPU`;
    $("station-pay").disabled = p.gpu < toll;
    $("station-decline").hidden = p.gpu < toll; // 不足時不得拒絕
    $("station-decline").textContent = "放棄";
  }
  $("station-modal").hidden = false;
}

function closeStation(action) {
  $("station-modal").hidden = true;
  state = resolveStation(state, { action, config: ctx.config });
  advanceFlow(state);
}

// ---------- 結束與其他 ----------

function openOver() {
  const rank = rankPlayers(state);
  $("over-ranking").innerHTML = rank
    .map((r, i) => `<li>${i + 1}. ${r.name.join("、")} — ${r.gpu} GPU（${state.winnerIds.includes(r.ids[0]) ? "🏆" : ""}）</li>`)
    .join("");
  $("over-modal").hidden = false;
}

function showBanner() {
  const el = $("banner");
  if (state.banner) {
    el.textContent = state.banner;
    el.hidden = false;
  } else {
    el.hidden = true;
  }
}

function render() {
  renderBoard();
  showBanner();

  $("players").innerHTML = state.players
    .map((p, i) => {
      const active = i === state.turnIndex && state.phase !== PHASE.OVER;
      const stations = p.stations.length ? `・算力站 ×${p.stations.length}` : "";
      const skip = p.skipTurns ? `・暫停 ${p.skipTurns}` : "";
      return `<li class="player ${active ? "active" : ""} token-${p.id}">
        <span class="pname">${p.name}${active ? "（目前回合）" : ""}</span>
        <span class="pgpu">${p.gpu} GPU${stations}${skip}</span>
        <span class="pstat">答對 ${p.stats.correct}・答錯 ${p.stats.wrong}</span>
      </li>`;
    })
    .join("");

  $("log").innerHTML = [...state.log].reverse().slice(0, 30).map((l) => `<li>${l}</li>`).join("");

  const p = state.players[state.turnIndex];
  $("hint-line").textContent =
    state.phase === PHASE.WAIT_ROLL ? `${p.name}，請擲骰（或點棋盤格位手動移動）` :
    state.phase === PHASE.MOVING ? `${p.name}：請在實體棋盤移動棋子，系統會自動辨識；也可點格位或按「手動確認」` :
    state.phase === PHASE.OVER ? "遊戲結束" : "";

  $("btn-roll").disabled = !canRoll(state);
  $("btn-confirm").disabled = state.phase !== PHASE.MOVING;
  $("dice").textContent = state.phase === PHASE.MOVING ? state.dice : "–";
}

// ---------- AR（可關閉；失敗不中斷遊戲） ----------

async function toggleAr() {
  const btn = $("btn-ar");
  const panel = $("ar-panel");
  if (ar.isRunning()) {
    ar.stop($("cam"));
    stopDetection();
    clearAr();
    ar.releaseDetection();
    panel.hidden = true;
    btn.textContent = "啟動辨識";
    btn.setAttribute("aria-pressed", "false");
    $("ar-status").textContent = "";
    return;
  }
  try {
    await ar.start($("cam"));
    panel.hidden = false;
    btn.textContent = "關閉辨識";
    btn.setAttribute("aria-pressed", "true");
    $("ar-status").textContent = "攝影機已開啟：ArUco 定位＋棋子格位辨識";
    startDetection();
  } catch (e) {
    panel.hidden = false;
    $("ar-status").textContent =
      e.code === "UNSUPPORTED"
        ? "此瀏覽器不支援攝影機，請改用滑鼠點選格位。"
        : "無法取得攝影機權限，請改用滑鼠點選格位。";
    alert("攝影機不可用：遊戲仍可用滑鼠點選格位完整遊玩。");
  }
}

// ---------- 新遊戲 ----------

function newGame() {
  const names = (prompt("輸入玩家名稱（2～4 人，用逗號分隔）", "玩家1,玩家2,玩家3") ?? "")
    .split(/[,，]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, ctx.config.playersMax);
  if (names.length < ctx.config.playersMin) {
    alert(`至少 ${ctx.config.playersMin} 位玩家`);
    return;
  }
  stopDetection();
  clearAr();
  lastDetection = null;
  storage.clear();
  state = attachBoard(createGame({ players: names, config: ctx.config, board: ctx.board, cards: ctx.cards }), ctx.board);
  advanceFlow(state);
}

// ---------- 標籤 ----------

const LEVELS = { 1: "基礎題", 2: "進階題", 3: "挑戰題" };
const TOPICS = {
  "ai-basics": "AI 基礎", genai: "生成式 AI", privacy: "資料隱私",
  copyright: "著作權", bias: "演算法偏見", sustainability: "AI 永續",
};
const levelLabel = (l) => LEVELS[l] ?? `Level ${l}`;
const topicLabel = (t) => TOPICS[t] ?? t;

// ---------- 啟動 ----------

async function boot() {
  ctx = await loadAll();

  const saved = storage.load();
  if (saved) {
    state = attachBoard(saved, ctx.board);
  } else {
    state = attachBoard(
      createGame({ players: ["玩家1", "玩家2", "玩家3"], config: ctx.config, board: ctx.board, cards: ctx.cards }),
      ctx.board
    );
  }

  $("btn-roll").addEventListener("click", doRoll);
  $("btn-new").addEventListener("click", newGame);
  $("btn-clear").addEventListener("click", () => {
    storage.clear();
    newGame();
  });
  $("btn-ar").addEventListener("click", toggleAr);
  $("btn-confirm").addEventListener("click", manualConfirm);
  $("fx-skip").addEventListener("click", () => {
    hideEffectUi();
    arScene?.skipEffect();
  });

  $("quiz-submit").addEventListener("click", submitQuiz);
  $("quiz-reveal").addEventListener("click", revealAnswer);
  $("quiz-hint-btn").addEventListener("click", doHint);
  $("quiz-answer").addEventListener("keydown", (e) => {
    if (e.key === "Enter") submitQuiz();
  });

  $("card-ok").addEventListener("click", closeCard);
  $("station-buy").addEventListener("click", () => closeStation("buy"));
  $("station-pay").addEventListener("click", () => closeStation("pay"));
  $("station-decline").addEventListener("click", () => closeStation("decline"));
  $("over-close").addEventListener("click", () => { $("over-modal").hidden = true; });

  document.addEventListener("keydown", (e) => {
    if (e.key === " " && state && canRoll(state) && $("quiz-modal").hidden) {
      e.preventDefault();
      doRoll();
    }
  });

  // 離開頁面時釋放攝影機與辨識資源
  window.addEventListener("pagehide", () => {
    stopDetection();
    clearAr();
    ar.stop($("cam"));
    ar.releaseDetection();
    arScene?.dispose();
    arScene = null;
  });

  window.addEventListener("resize", () => {
    if (!arScene) return;
    const box = cameraBox();
    arScene.resize(box.width, box.height);
  });

  advanceFlow(state);
  if (state.phase === PHASE.MOVING) startDetection();
}

boot().catch((e) => {
  console.error(e);
  document.body.innerHTML = `<p style="padding:2rem;font-family:sans-serif">載入失敗：${e.message}<br>請用靜態伺服器開啟（python3 -m http.server 8000 -d prototype）。</p>`;
});
