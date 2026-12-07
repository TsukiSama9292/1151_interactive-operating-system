import { loadAll } from "./data.js";
import * as storage from "./storage.js";
import {
  PHASE, createGame, canRoll, rollDice, movePlayer, triggerTile,
  resolveQuiz, resolveCard, resolveStation, useHint, attachBoard, rankPlayers,
} from "./core.js";

let ctx = null;   // { config, board, questions, cards }
let state = null;

const $ = (id) => document.getElementById(id);
const TOTAL = 24; // 7×7 外圈格數（由 board.json 保證）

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
  const before = state.players[state.turnIndex].position;
  const steps = (tileIndex - before + TOTAL) % TOTAL || TOTAL;
  state = { ...state, dice: steps };
  state = movePlayer(state, ctx.config);
  state = triggerTile(state, ctx);
  advanceFlow(state);
}

// ---------- 流程推進 ----------

function advanceFlow(s) {
  state = attachBoard(s, ctx.board);
  storage.save(state);
  render();
  if (state.phase === PHASE.QUIZ) openQuiz();
  else if (state.phase === PHASE.CARD) openCard();
  else if (state.phase === PHASE.STATION) openStation();
  else if (state.phase === PHASE.OVER) openOver();
}

function doRoll() {
  if (!state || !canRoll(state)) return;
  state = attachBoard(rollDice(state, ctx.config), ctx.board);
  $("dice").textContent = state.dice;
  state = movePlayer(state, ctx.config);
  state = triggerTile(state, ctx);
  advanceFlow(state);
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
  $("quiz-hint").hidden = true;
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
    state.phase === PHASE.WAIT_ROLL ? `${p.name}，請擲骰（或直接點棋盤格位手動移動）` :
    state.phase === PHASE.MOVING ? "已擲骰，點棋盤格位移動" :
    state.phase === PHASE.OVER ? "遊戲結束" : "";

  $("btn-roll").disabled = !canRoll(state);
}

// ---------- AR（可關閉；失敗不中斷遊戲） ----------

let camStream = null;

async function toggleAr() {
  const btn = $("btn-ar");
  const panel = $("ar-panel");
  if (camStream) {
    camStream.getTracks().forEach((t) => t.stop());
    camStream = null;
    panel.hidden = true;
    btn.textContent = "啟動辨識";
    btn.setAttribute("aria-pressed", "false");
    $("ar-status").textContent = "";
    return;
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    alert("此瀏覽器不支援攝影機；請改用滑鼠點選格位移動。");
    return;
  }
  try {
    camStream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 } });
    $("cam").srcObject = camStream;
    panel.hidden = false;
    btn.textContent = "關閉辨識";
    btn.setAttribute("aria-pressed", "true");
    $("ar-status").textContent = "攝影機已開啟（辨識管線：OpenCV.js 角點偵測，實作中）";
  } catch (e) {
    $("ar-status").textContent = "無法取得攝影機權限，請改用滑鼠點選格位。";
    panel.hidden = false;
    alert("攝影機權限被拒或無裝置：遊戲仍可用滑鼠點選格位完整遊玩。");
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

  advanceFlow(state);
}

boot().catch((e) => {
  console.error(e);
  document.body.innerHTML = `<p style="padding:2rem;font-family:sans-serif">載入失敗：${e.message}<br>請用靜態伺服器開啟（python3 -m http.server 8000 -d prototype）。</p>`;
});
