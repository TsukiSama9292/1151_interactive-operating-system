// 整合 E2E（手動執行，不進 node --test glob）：
//   1) python3 -m http.server 8126 -d prototype
//   2) chromium --headless=new --no-sandbox --remote-debugging-port=9225 --user-data-dir=/tmp/opencode/e2e about:blank
//   3) node prototype/tests/e2e-smoke.mjs
// 驗證五情境：假 CV 全流程、手動滑鼠／鍵盤選格、無 WebGL、減少動態效果、破產結算。
// 每項都有明確斷言，失敗時非零退出。
// 限制：headless 環境 WebGL 可能不可用，故只檢查 canvas 與影片的幾何對齊，
//       不做像素／標記位置斷言；對位正確性由 ar-render.test.mjs 的合成透視夾具驗證。
const BASE = process.env.E2E_BASE ?? "http://127.0.0.1:8126";
const PORT = process.env.E2E_CDP ?? "9225";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function newPage() {
  return (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: "PUT" })).json();
}
function connect(page) {
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0;
  const pend = new Map();
  const errs = [];
  ws.addEventListener("message", (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
    if (m.method === "Runtime.exceptionThrown") errs.push(String(m.params.exceptionDetails?.exception?.description).slice(0, 250));
    if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errs.push(m.params.args.map((a) => a.value ?? a.description).join(" "));
  });
  const send = (method, params = {}) => new Promise((res) => {
    const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params }));
  });
  return { ws, errs, send, ev: async (e) => (await send("Runtime.evaluate", { expression: e, returnByValue: true })).result?.result?.value };
}

async function fakeCvFlow() {
  const c = connect(await newPage());
  await new Promise((r) => c.ws.addEventListener("open", r));
  await c.send("Runtime.enable"); await c.send("Page.enable");
  await c.send("Page.navigate", { url: `${BASE}/index.html?fakeCv=1` }); await sleep(1200);
  await c.ev(`localStorage.clear()`);
  await c.send("Page.navigate", { url: `${BASE}/index.html?fakeCv=1` }); await sleep(1800);
  const out = {};
  out.rollEnabled = await c.ev(`!document.getElementById('btn-roll').disabled`);
  await c.ev(`document.getElementById('btn-roll').click()`); await sleep(700);
  out.modal = await c.ev(`['quiz-modal','card-modal','station-modal'].filter(id=>!document.getElementById(id).hidden).join(',')`);
  if (out.modal === "quiz-modal") {
    await c.ev(`document.getElementById('quiz-answer').value='不知道';document.getElementById('quiz-submit').click()`); await sleep(150);
    await c.ev(`document.getElementById('quiz-submit').click()`); await sleep(400);
  }
  out.nextPlayer = await c.ev(`document.querySelectorAll('#players li')[1].textContent.includes('目前回合')`);
  out.saved = await c.ev(`!!localStorage.getItem('monopoly-ai-save-v1')`);
  out.arCanvas = await c.ev(`!!document.getElementById('ar-canvas')`);
  out.arOverlay = await c.ev(`!!document.querySelector('.cam-wrap #ar-canvas')`);
  out.arAligned = await c.ev(`(()=>{const c=document.getElementById('ar-canvas').getBoundingClientRect();const v=document.getElementById('cam').getBoundingClientRect();return Math.abs(c.left-v.left)<2&&Math.abs(c.top-v.top)<2&&Math.abs(c.width-v.width)<2&&Math.abs(c.height-v.height)<2})()`);
  out.arFailure = await c.ev(`document.getElementById('cv-status').textContent.includes('失敗')`);
  out.fxLabel = await c.ev(`(()=>{const el=document.getElementById('fx-label');return el.hidden||el.getClientRects().length===0 ? '' : el.textContent})()`);
  out.errors = c.errs;
  c.ws.close();
  return out;
}

async function manualFlow() {
  const c = connect(await newPage());
  await new Promise((r) => c.ws.addEventListener("open", r));
  await c.send("Runtime.enable"); await c.send("Page.enable");
  await c.send("Page.navigate", { url: `${BASE}/index.html` }); await sleep(1200);
  await c.ev(`localStorage.clear()`);
  await c.send("Page.navigate", { url: `${BASE}/index.html` }); await sleep(1500);
  const out = {};
  await c.ev(`document.getElementById('btn-roll').click()`); await sleep(250);
  out.cvStatus = await c.ev(`document.getElementById('cv-status').textContent`);
  await c.ev(`document.querySelector('[data-index="1"]').click()`); await sleep(250);
  out.mouseQuiz = await c.ev(`!document.getElementById('quiz-modal').hidden`);
  await c.ev(`document.getElementById('quiz-answer').value='不知道';document.getElementById('quiz-submit').click()`); await sleep(120);
  await c.ev(`document.getElementById('quiz-submit').click()`); await sleep(300);
  await c.ev(`document.getElementById('btn-roll').click()`); await sleep(200);
  await c.ev(`(()=>{const el=document.querySelector('[data-index="3"]');el.focus();el.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));})()`); await sleep(300);
  out.keyboardModal = await c.ev(`['quiz-modal','card-modal','station-modal'].filter(id=>!document.getElementById(id).hidden).join(',')`);
  out.tileFocusable = await c.ev(`document.querySelector('[data-index="5"]').getAttribute('tabindex')`);
  out.errors = c.errs;
  c.ws.close();
  return out;
}

// 降級情境：無 WebGL 與 prefers-reduced-motion 分開驗證
async function degradedFlow({ webgl = false, reduced = false } = {}) {
  const page = await newPage();
  const c = connect(page);
  await new Promise((r) => c.ws.addEventListener("open", r));
  await c.send("Runtime.enable"); await c.send("Page.enable");
  if (webgl) {
    await c.send("Page.addScriptToEvaluateOnNewDocument", {
      source: `(()=>{const orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...rest){return /webgl/i.test(type)?null:orig.call(this,type,...rest)}})()`,
    });
  }
  if (reduced) {
    await c.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  }
  await c.send("Page.navigate", { url: `${BASE}/index.html` }); await sleep(1200);
  await c.ev(`localStorage.clear()`);
  await c.send("Page.navigate", { url: `${BASE}/index.html` }); await sleep(1500);
  const out = {};
  out.reducedMotion = await c.ev(`matchMedia('(prefers-reduced-motion: reduce)').matches`);
  out.webglDisabled = await c.ev(`!document.createElement('canvas').getContext('webgl')`);
  await c.ev(`document.getElementById('btn-roll').click()`); await sleep(250);
  await c.ev(`document.querySelector('[data-index="1"]').click()`); await sleep(250);
  out.stillPlayable = await c.ev(`!document.getElementById('quiz-modal').hidden`);
  await c.ev(`document.getElementById('quiz-answer').value='不知道';document.getElementById('quiz-submit').click()`); await sleep(120);
  await c.ev(`document.getElementById('quiz-submit').click()`); await sleep(300);
  out.nextPlayer = await c.ev(`document.querySelectorAll('#players li')[1].textContent.includes('目前回合')`);
  out.errors = c.errs;
  c.ws.close();
  return out;
}

// 破產結局：把存檔中玩家 GPU 調低，答錯後立刻進入 GAME_OVER
async function gameOverFlow() {
  const page = await newPage();
  const c = connect(page);
  await new Promise((r) => c.ws.addEventListener("open", r));
  await c.send("Runtime.enable"); await c.send("Page.enable");
  const url = `${BASE}/index.html`;
  await c.send("Page.navigate", { url }); await sleep(1200);
  await c.ev(`localStorage.clear()`);
  await c.send("Page.navigate", { url }); await sleep(1500);
  await c.ev(`(()=>{const k='monopoly-ai-save-v1';const s=JSON.parse(localStorage.getItem(k));s.players[0].gpu=20;localStorage.setItem(k,JSON.stringify(s))})()`);
  await c.send("Page.navigate", { url }); await sleep(1500);
  await c.ev(`document.getElementById('btn-roll').click()`); await sleep(200);
  await c.ev(`document.querySelector('[data-index="1"]').click()`); await sleep(200);
  await c.ev(`document.getElementById('quiz-answer').value='不知道';document.getElementById('quiz-submit').click()`); await sleep(120);
  await c.ev(`document.getElementById('quiz-submit').click()`); await sleep(350);
  const out = {
    gameOver: await c.ev(`!document.getElementById('over-modal').hidden`),
    winner: await c.ev(`document.getElementById('over-ranking').textContent.includes('🏆')`),
    errors: c.errs,
  };
  c.ws.close();
  return out;
}

const result = {
  fakeCv: await fakeCvFlow(),
  manual: await manualFlow(),
  noWebgl: await degradedFlow({ webgl: true }),
  reducedMotion: await degradedFlow({ reduced: true }),
  gameOver: await gameOverFlow(),
};

const failures = [];
const check = (ok, msg) => { if (!ok) failures.push(msg); };
check(result.fakeCv.rollEnabled && result.fakeCv.modal && result.fakeCv.nextPlayer && result.fakeCv.saved && result.fakeCv.arAligned && !result.fakeCv.arFailure, "假 CV 全流程");
check(result.fakeCv.fxLabel && result.fakeCv.errors.length === 0, "特效文字與 console");
check(result.manual.mouseQuiz && result.manual.keyboardModal && result.manual.tileFocusable === "0" && result.manual.errors.length === 0, "手動滑鼠／鍵盤");
check(result.noWebgl.webglDisabled && result.noWebgl.stillPlayable && result.noWebgl.nextPlayer && result.noWebgl.errors.length === 0, "無 WebGL 降級");
check(result.reducedMotion.reducedMotion && result.reducedMotion.stillPlayable && result.reducedMotion.nextPlayer && result.reducedMotion.errors.length === 0, "減少動態效果降級");
check(result.gameOver.gameOver && result.gameOver.winner && result.gameOver.errors.length === 0, "破產結算與勝利判定");

if (failures.length) {
  console.error(JSON.stringify({ failures, result }, null, 2));
  process.exit(1);
}
console.log(JSON.stringify(result, null, 2));
process.exit(0);
