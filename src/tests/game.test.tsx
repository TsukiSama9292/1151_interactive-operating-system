// @vitest-environment jsdom
// Vitest + Testing Library：完整回合操作流程（工單 03）
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import Game from "../components/Game";
import CameraStage from "../components/CameraStage";
import { createRef } from "react";
import CardPanel from "../components/CardPanel";
import { cardArt } from "../lib/card-assets";
import { board, cards, config, questions } from "../lib/data";
import { PHASE, attachBoard, createGame } from "../lib/core";
import { correctAnswerText } from "../lib/ui";
import * as storage from "../lib/storage";
import { snapshotOf } from "../lib/undo";
import type { Card, GameState, Player, Question } from "../lib/types";

// 開新局種子 = Date.now()：固定回傳可被 3 整除的時間，讓預設 3 人局起始玩家為玩家 1（與既有流程測試一致）。
let mockNow = 1700000000000;

beforeEach(() => {
  localStorage.clear();
  cleanup();
  mockNow = 1700000000000;
  vi.spyOn(Date, "now").mockImplementation(() => mockNow);
});

afterEach(() => {
  vi.restoreAllMocks();
});

// 當前回合以 aria-current 標記，玩家名稱另以 badge 呈現；測試讀名稱本體。
function currentPlayerName(): string {
  return document.querySelector(".player[aria-current='true'] .pname")?.firstChild?.textContent ?? "";
}

function openPlayerDetails() {
  fireEvent.click(screen.getByRole("button", { name: "顯示玩家詳情" }));
}

function openSettings() {
  if (!screen.queryByRole("group", { name: "遊戲設定" })) {
    fireEvent.click(screen.getByRole("button", { name: "設定" }));
  }
  return screen.getByRole("group", { name: "遊戲設定" });
}

// 選擇題按選項；value 可指定刻意答錯的選項 id。
function submitQuiz(dialog: HTMLElement, question: Question | undefined, value?: string) {
  const optionId = value ?? question?.correctOptionId;
  expect(optionId, "選擇題應有正解選項").toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: new RegExp(`^${optionId}．`) }));
  fireEvent.click(within(dialog).getByRole("button", { name: "送出答案" }));
}

function submitWrongQuiz(dialog: HTMLElement, question: Question | undefined) {
  const wrong = question?.options.find((option) => option.id !== question.correctOptionId);
  expect(wrong, "選擇題應有非正解選項").toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: new RegExp(`^${wrong!.id}．`) }));
  fireEvent.click(within(dialog).getByRole("button", { name: "送出答案" }));
}

async function answerCurrentQuiz(value?: string) {
  const dialog = await screen.findByRole("dialog");
  const text = within(dialog).getByRole("heading", { level: 2 }).textContent ?? "";
  const question = questions.questions.find((q) => q.text === text);
  submitQuiz(dialog, question, value);
  // 兩段式回饋：先看結果與解析，再按「繼續」結算。
  const dialogNow = screen.queryByRole("dialog");
  if (dialogNow && within(dialogNow).queryByRole("button", { name: "繼續" })) {
    fireEvent.click(within(dialogNow).getByRole("button", { name: "繼續" }));
  }
  return question;
}

test("擲骰 → 手動選格 → 答對 → 換手且 GPU 增加", async () => {
  render(<Game />);
  const roll = await screen.findByRole("button", { name: "擲骰" });

  fireEvent.click(roll);
  expect(roll).toHaveProperty("disabled", true);
  fireEvent.click(screen.getByRole("button", { name: /移動到題目・基礎，格位 1，/ }));

  const dialog = await screen.findByRole("dialog");
  const text = within(dialog).getByRole("heading", { level: 2 }).textContent ?? "";
  const question = questions.questions.find((q) => q.text === text);
  expect(question, `找不到題目：${text}`).toBeTruthy();

  submitQuiz(dialog, question);
  expect(within(dialog).getByText(/答對了/)).toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: "繼續" }));

  expect(screen.queryByRole("dialog")).toBeNull();
  openPlayerDetails();
  expect(screen.getByText(/答對 1・答錯 0/)).toBeTruthy();
  expect(currentPlayerName()).toBe("玩家 2");
});

test("答錯先顯示圖示＋文字與解析，繼續後才扣分（不只靠顏色）", async () => {
  render(<Game />);
  fireEvent.click(await screen.findByRole("button", { name: "顯示玩家詳情" }));
  fireEvent.click(await screen.findByRole("button", { name: "擲骰" }));
  fireEvent.click(screen.getByRole("button", { name: /移動到題目・基礎，格位 1，/ }));

  const dialog = await screen.findByRole("dialog");
  const text = within(dialog).getByRole("heading", { level: 2 }).textContent ?? "";
  const question = questions.questions.find((q) => q.text === text)!;
  submitWrongQuiz(dialog, question);

  expect(within(dialog).getByText(/答錯了/)).toBeTruthy();
  expect(within(dialog).getByText(/正解：/)).toBeTruthy();
  expect(within(dialog).getByText(new RegExp(question.explanation.slice(0, 8)))).toBeTruthy();
  expect(within(dialog).getByText(/資料來源：/)).toBeTruthy();
  // 尚未按繼續：統計還沒變動。
  expect(screen.getAllByText(/答對 0・答錯 0/).length).toBeGreaterThan(0);

  fireEvent.click(within(dialog).getByRole("button", { name: "繼續" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByText(/答對 0・答錯 1/)).toBeTruthy();
});

test("未選選項按直接看答案：顯示正解與解析、不計分並可繼續", async () => {
  const { container } = render(<Game />);
  fireEvent.click(await screen.findByRole("button", { name: "擲骰" }));
  fireEvent.click(screen.getByRole("button", { name: /移動到題目・基礎，格位 1，/ }));

  const dialog = await screen.findByRole("dialog");
  const text = within(dialog).getByRole("heading", { level: 2 }).textContent ?? "";
  const question = questions.questions.find((q) => q.text === text)!;
  fireEvent.click(within(dialog).getByRole("button", { name: "直接看答案" }));

  expect(within(dialog).getByText(/一起看答案（不計分）/)).toBeTruthy();
  expect(within(dialog).getByText(new RegExp(`正解：${correctAnswerText(question)}`))).toBeTruthy();
  expect(within(dialog).getByText(new RegExp(question.explanation.slice(0, 8)))).toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: "繼續" }));

  expect(screen.queryByRole("dialog")).toBeNull();
  // 換手到玩家 2；兩人仍是 3 GPU，共同判定不記答對也不記答錯。
  expect(currentPlayerName()).toBe("玩家 2");
  openPlayerDetails();
  const statCells = [...container.querySelectorAll(".pstat")].map((node) => node.textContent ?? "");
  expect(statCells.length).toBeGreaterThan(0);
  expect(statCells.every((text) => text.startsWith("答對 0・答錯 0"))).toBe(true);
  const gpuCells = [...container.querySelectorAll(".pgpu")].map((node) => node.textContent);
  expect(gpuCells.every((text) => text === "3 GPU")).toBe(true);
});

test("HUD：回合橫幅說明誰的回合與下一步，玩家卡有編號、GPU、答對答錯", async () => {
  const { container } = render(<Game />);
  expect(await screen.findByText("玩家 1 的回合")).toBeTruthy();
  expect(screen.getByText("下一步：擲骰")).toBeTruthy();
  expect(screen.queryByRole("meter")).toBeNull();

  const cards = [...container.querySelectorAll(".player")];
  expect(cards.length).toBeGreaterThan(0);
  expect(cards[0].querySelector(".piece-dot")?.textContent).toBe("1");
  expect(cards[0].querySelector(".pgpu")?.textContent).toContain("3 GPU");
  // 精簡模式不顯示統計與銀行列。
  expect(cards[0].querySelector(".pstat")).toBeNull();
  expect(screen.queryByText(/銀行/)).toBeNull();
  const toggle = screen.getByRole("button", { name: "顯示玩家詳情" });
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(toggle);
  expect(screen.getByRole("button", { name: "收合玩家詳情" }).getAttribute("aria-expanded")).toBe("true");
  expect(container.querySelector(".player .pstat")?.textContent).toMatch(/答對 0・答錯 0/);
  expect(container.querySelector(".turn-tag")?.textContent).toBe("目前回合");
  expect(screen.getByText(/銀行 21／30 GPU/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "收合玩家詳情" }));
  expect(container.querySelector(".player .pstat")).toBeNull();
});

test("一畫面一主行動：等待擲骰時只留必要控制，且不重複顯示多餘提示文字", async () => {
  const { container } = render(<Game />);
  await screen.findByRole("button", { name: "擲骰" });
  expect(screen.queryByRole("button", { name: "以目前辨識到的代表物位置確認移動" })).toBeNull();
  expect(container.querySelector(".dice")).toBeNull();
  expect(screen.queryByText(/輪到移動時才能確認/)).toBeNull();
  expect(screen.queryByText(/請擲骰開始回合/)).toBeNull();
  expect(screen.getByRole("group", { name: "回合行動" })).toBeTruthy();
});

test("事件紀錄預設收起，可展開與收起且收起後不佔棋盤空間", async () => {
  render(<Game />);
  await screen.findByText("玩家 1 的回合");
  expect(screen.queryByRole("heading", { name: "事件紀錄" })).toBeNull();
  const expand = screen.getByRole("button", { name: "展開事件紀錄" });
  expect(expand.getAttribute("aria-expanded")).toBe("false");

  fireEvent.click(expand);
  expect(screen.getByRole("heading", { name: "事件紀錄" })).toBeTruthy();
  expect(screen.getByText(/還沒有事件/)).toBeTruthy();
  const collapse = screen.getByRole("button", { name: "收起事件紀錄" });
  expect(collapse.getAttribute("aria-expanded")).toBe("true");

  fireEvent.click(collapse);
  expect(screen.queryByRole("heading", { name: "事件紀錄" })).toBeNull();
  expect(screen.getByRole("button", { name: "展開事件紀錄" }).getAttribute("aria-expanded")).toBe("false");
});

test("動畫播放期間其他行動禁用且不顯示動畫提示；無相機時給出指引", async () => {
  render(<Game />);
  await screen.findByRole("button", { name: "擲骰" });

  fireEvent.click(screen.getByRole("button", { name: "開啟相機" }));
  await waitFor(() => {
    expect(screen.getAllByText(/不支援相機|找不到可用的相機|相機權限被拒絕/).length).toBeGreaterThan(0);
  });

  fireEvent.click(screen.getByRole("button", { name: "擲骰" }));
  expect(screen.getByRole("button", { name: "以目前辨識到的代表物位置確認移動" })).toHaveProperty("disabled", true);
  expect(screen.getByRole("button", { name: "開啟相機" })).toHaveProperty("disabled", true);
  expect(screen.queryByText(/動畫播放中|代表物自動前進中|請先跳過動畫|等代表物停下再確認|先暫停相機|其他行動先暫停/)).toBeNull();
  expect(document.getElementById("roll-reason")).toBeNull();
  expect(document.getElementById("confirm-reason")).toBeNull();
  expect(document.getElementById("animation-reason")).toBeNull();
  expect(document.getElementById("camera-reason")).toBeNull();
  expect(screen.getByRole("button", { name: "跳過動畫" })).toBeTruthy();
});

test("AR 模式：擲骰後不自動移動，必須手動確認才觸發題目／卡片", async () => {
  const { container } = render(<Game />);
  await screen.findByRole("button", { name: "開啟相機" });
  fireEvent.click(screen.getByRole("button", { name: "開啟相機" }));
  // 相機權限失敗（jsdom 無相機）時改用示範模式開啟，仍走 AR 手動路徑。
  if (!document.querySelector(".camera-stage:not([hidden])")) {
    window.history.replaceState({}, "", "/?fakeCv=1");
    fireEvent.click(screen.getByRole("button", { name: "開啟相機" }));
  }
  await screen.findByRole("button", { name: "關閉相機" });

  // AR 小窗預覽：開啟後出現，與全幅疊合並存；可再次關閉。
  // 小窗受 webgl 守衛：jsdom 無 WebGL 時不渲染，只驗按鈕的 pressed 同步。
  const previewToggle = screen.getByRole("button", { name: "3D 小窗" });
  expect(previewToggle.getAttribute("aria-pressed")).toBe("false");
  fireEvent.click(previewToggle);
  expect(previewToggle.getAttribute("aria-pressed")).toBe("true");
  if (document.querySelector(".ar-board-stage")) {
    expect(document.getElementById("ar-preview")).toBeTruthy();
  }
  fireEvent.click(previewToggle);
  expect(previewToggle.getAttribute("aria-pressed")).toBe("false");
  expect(document.getElementById("ar-preview")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "擲骰" }));
  // AR：骰子動畫照常播放（dice 顯示、無跳過按鈕），結束後才提示手動移動；
  // 代表物尚未移動，不應放出題目／卡片面板。
  await waitFor(() => {
    expect(container.querySelector(".dice")).toBeTruthy();
  });
  expect(screen.queryByRole("button", { name: "跳過動畫" })).toBeNull();
  expect(container.querySelector(".quiz-panel, .card-panel")).toBeNull();
  // 骰子動畫約 650ms 後結束，期間 hint 隱藏；等待手動確認可用後再斷言提示。
  await waitFor(() => {
    expect(screen.getByRole("button", { name: "以目前辨識到的代表物位置確認移動" })).toBeTruthy();
  }, { timeout: 3000 });

  // 按手動確認（示範模式自動給落點）後才進入題目／卡片（容許任一面板出現）。
  fireEvent.click(screen.getByRole("button", { name: "以目前辨識到的代表物位置確認移動" }));
  await waitFor(() => {
    expect(
      container.querySelector(".quiz-panel, .card-panel") ??
        container.querySelector(".turn-banner")?.textContent?.includes("下一步"),
    ).toBeTruthy();
  });
  window.history.replaceState({}, "", "/");
});

test("相機全幅視圖：點擊後才開啟、aria-pressed 同步、關閉後隱藏", async () => {
  window.history.replaceState({}, "", "/?fakeCv=1");
  try {
    render(<Game />);
    const open = await screen.findByRole("button", { name: "開啟相機" });
    expect(open.getAttribute("aria-pressed")).toBe("false");
    expect(screen.queryByRole("region", { name: "相機畫面" })).toBeNull();

    fireEvent.click(open);
    const close = await screen.findByRole("button", { name: "關閉相機" });
    expect(close.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("region", { name: "相機畫面" })).toBeTruthy();
    expect(screen.getByText(/畫面只在這台裝置處理/)).toBeTruthy();
    // 玩家介面不出現影像技術名詞。
    expect(screen.queryByText(/ArUco|OpenCV/)).toBeNull();

    fireEvent.click(close);
    const reopened = await screen.findByRole("button", { name: "開啟相機" });
    expect(reopened.getAttribute("aria-pressed")).toBe("false");
    expect(screen.queryByRole("region", { name: "相機畫面" })).toBeNull();
  } finally {
    window.history.replaceState({}, "", "/");
  }
});

test("AR 精簡 HUD：根節點 ar-mode、齒輪設定可展開、事件紀錄與小地圖預設收起（工單 15）", async () => {
  window.history.replaceState({}, "", "/?fakeCv=1");
  try {
    const { container } = render(<Game />);
    fireEvent.click(await screen.findByRole("button", { name: "開啟相機" }));
    await screen.findByRole("button", { name: "關閉相機" });
    expect(container.querySelector(".app-shell.ar-mode")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "棋盤小地圖" })).toBeNull();

    const toggle = screen.getByRole("button", { name: "設定" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(toggle.getAttribute("aria-controls")).toBe("settings-panel");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(container.querySelector("#settings-panel")).toBeTruthy();
    // 面板內的畫質與人數控制仍可操作（鍵盤可達）。
    expect(screen.getByLabelText("畫質")).toBeTruthy();
    expect(screen.getByLabelText("玩家人數")).toBeTruthy();

    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(container.querySelector("#settings-panel")).toBeNull();

    // 事件紀錄與小地圖在 AR 都先收起；展開事件紀錄後才能再展開小地圖。
    expect(screen.queryByRole("heading", { name: "事件紀錄" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "展開事件紀錄" }));
    expect(screen.getByRole("heading", { name: "事件紀錄" })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "棋盤小地圖" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "展開小地圖" }));
    expect(screen.getByRole("region", { name: "棋盤小地圖" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "收合小地圖" }));
    expect(screen.queryByRole("region", { name: "棋盤小地圖" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "收起事件紀錄" }));
    expect(screen.queryByRole("heading", { name: "事件紀錄" })).toBeNull();
  } finally {
    window.history.replaceState({}, "", "/");
  }
});

test("相機裝置選擇：有裝置時顯示相機選單並回呼，無裝置不顯示（工單 16/18）", () => {
  const onDeviceChange = vi.fn();
  const { rerender } = render(
    <CameraStage
      active
      videoRef={createRef<HTMLVideoElement>()}
      canvasRef={createRef<HTMLCanvasElement>()}
      message="把整個棋盤拍進畫面"
      summary="棋盤四角 4/4"
      lost={false}
      devices={[
        { deviceId: "cam1", label: "USB 相機" },
        { deviceId: "cam2", label: "內建鏡頭" },
      ]}
      deviceId="cam1"
      onDeviceChange={onDeviceChange}
    />
  );
  const select = screen.getByLabelText("相機");
  expect(select).toBeTruthy();
  select.focus();
  expect(document.activeElement).toBe(select);
  fireEvent.change(select, { target: { value: "cam2" } });
  expect(onDeviceChange).toHaveBeenCalledWith("cam2");

  rerender(
    <CameraStage
      active
      videoRef={createRef<HTMLVideoElement>()}
      canvasRef={createRef<HTMLCanvasElement>()}
      message="把整個棋盤拍進畫面"
      summary=""
      lost={false}
      devices={[]}
    />
  );
  expect(screen.queryByLabelText("相機")).toBeNull();
});

test("齒輪設定可聚焦，展開後畫質選單可聚焦（工單 18）", async () => {
  render(<Game />);
  const toggle = await screen.findByRole("button", { name: "設定" });
  toggle.focus();
  expect(document.activeElement).toBe(toggle);
  fireEvent.click(toggle);
  const quality = screen.getByLabelText("畫質");
  quality.focus();
  expect(document.activeElement).toBe(quality);
});

test("齒輪設定：點擊外部或按 Escape 關閉，Escape 將焦點還給設定按鈕", async () => {
  render(<Game />);
  const toggle = await screen.findByRole("button", { name: "設定" });
  fireEvent.click(toggle);
  expect(screen.getByRole("group", { name: "遊戲設定" })).toBeTruthy();
  fireEvent.mouseDown(document.body);
  expect(screen.queryByRole("group", { name: "遊戲設定" })).toBeNull();

  fireEvent.click(toggle);
  const quality = screen.getByLabelText("畫質");
  quality.focus();
  fireEvent.keyDown(quality, { key: "Escape" });
  expect(screen.queryByRole("group", { name: "遊戲設定" })).toBeNull();
  expect(document.activeElement).toBe(toggle);
});

test("棋盤小地圖預設收起，可展開檢視並收合", async () => {
  render(<Game />);
  await screen.findByText("玩家 1 的回合");
  expect(screen.queryByRole("region", { name: "棋盤小地圖" })).toBeNull();
  const expand = screen.getByRole("button", { name: "展開小地圖" });
  expect(expand.getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(expand);
  expect(screen.getByRole("region", { name: "棋盤小地圖" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "收合小地圖" }));
  expect(screen.queryByRole("region", { name: "棋盤小地圖" })).toBeNull();
});

test("相機權限只在使用者點擊後索取；拒絕時給出中文指引且不中斷遊戲", async () => {
  const getUserMedia = vi.fn().mockRejectedValue(
    Object.assign(new Error("denied"), { name: "NotAllowedError" })
  );
  const original = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia },
  });
  try {
    render(<Game />);
    await screen.findByRole("button", { name: "開啟相機" });
    expect(getUserMedia).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "開啟相機" }));
    await waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(1));
    await waitFor(() => {
      expect(screen.getAllByText(/相機權限被拒絕/).length).toBeGreaterThan(0);
    });
    expect(screen.getByRole("button", { name: "開啟相機" }).getAttribute("aria-pressed")).toBe("false");
    expect(screen.queryByRole("region", { name: "相機畫面" })).toBeNull();
    expect(screen.getByRole("button", { name: "擲骰" })).toHaveProperty("disabled", false);
  } finally {
    if (original) Object.defineProperty(navigator, "mediaDevices", original);
    else delete (navigator as { mediaDevices?: unknown }).mediaDevices;
  }
});

test("每局開新局使用不同亂數種子（非固定 12345），骰子序列不再每局相同（種子修復）", async () => {
  render(<Game />);
  await screen.findByRole("button", { name: "擲骰" });
  const first = JSON.parse(localStorage.getItem("monopoly-ai-save-v4") ?? "{}");
  expect(first.rngSeed).not.toBe(12345);

  mockNow += 1000;
  openSettings();
  fireEvent.click(screen.getByRole("button", { name: "新遊戲" }));
  const second = JSON.parse(localStorage.getItem("monopoly-ai-save-v4") ?? "{}");
  expect(second.rngSeed).not.toBe(first.rngSeed);

  mockNow += 1000;
  openSettings();
  fireEvent.click(screen.getByRole("button", { name: "新遊戲" }));
  const third = JSON.parse(localStorage.getItem("monopoly-ai-save-v4") ?? "{}");
  expect(third.rngSeed).not.toBe(second.rngSeed);
});

test("清除存檔後回到新遊戲初始狀態", async () => {
  render(<Game />);
  fireEvent.click(await screen.findByRole("button", { name: "擲骰" }));
  expect(screen.getByRole("button", { name: "擲骰" })).toHaveProperty("disabled", true);

  openSettings();
  fireEvent.click(screen.getByRole("button", { name: "清除存檔" }));
  expect(await screen.findByRole("button", { name: "擲骰" })).toHaveProperty("disabled", false);
  expect(localStorage.getItem("monopoly-ai-save-v4")).toBeTruthy();
});

test("重新掛載後從 localStorage 續玩", async () => {
  const first = render(<Game />);
  fireEvent.click(await screen.findByRole("button", { name: "擲骰" }));
  fireEvent.click(screen.getByRole("button", { name: /移動到題目・基礎，格位 1，/ }));
  const dialog = await screen.findByRole("dialog");
  const text = within(dialog).getByRole("heading", { level: 2 }).textContent ?? "";
  const question = questions.questions.find((q) => q.text === text)!;
  submitQuiz(dialog, question);
  fireEvent.click(within(dialog).getByRole("button", { name: "繼續" }));
  first.unmount();

  render(<Game />);
  fireEvent.click(await screen.findByRole("button", { name: "顯示玩家詳情" }));
  expect(await screen.findByText(/答對 1・答錯 0/)).toBeTruthy();
});

test("使用影片提示立即存檔：重新整理仍折半，答對只撥折半獎勵且不新增撤回快照", async () => {
  const first = render(<Game />);
  fireEvent.click(await screen.findByRole("button", { name: "擲骰" }));
  fireEvent.click(screen.getByRole("button", { name: /移動到題目・進階，格位 3/ }));

  const dialog = await screen.findByRole("dialog");
  const text = within(dialog).getByRole("heading", { level: 2 }).textContent ?? "";
  const question = questions.questions.find((q) => q.text === text)!;
  expect(question.level).toBe(2);

  const undoBefore = localStorage.getItem("monopoly-ai-undo-v4");
  fireEvent.click(within(dialog).getByRole("button", { name: "看影片提示" }));
  expect(within(dialog).getByTitle(/^教學影片：/)).toBeTruthy();
  expect(within(dialog).getByText(/答對 \+1 GPU・答錯 −1 GPU/)).toBeTruthy();
  // 使用提示不推入撤回快照，避免撤回後回到未折半狀態。
  expect(localStorage.getItem("monopoly-ai-undo-v4")).toBe(undoBefore);
  const before = JSON.parse(localStorage.getItem("monopoly-ai-save-v4")!);
  expect(before.pending.hintUsed).toBe(true);
  expect(before.players[0].gpu).toBe(config.initialGPU);

  first.unmount();
  render(<Game />);
  const dialogAgain = await screen.findByRole("dialog");
  expect(within(dialogAgain).getByRole("button", { name: "再看影片提示" })).toBeTruthy();
  expect(within(dialogAgain).getByText(/答對 \+1 GPU・答錯 −1 GPU/)).toBeTruthy();
  expect(within(dialogAgain).getByText(/已使用影片提示：答對獎勵減半/)).toBeTruthy();

  submitQuiz(dialogAgain, question);
  expect(within(dialogAgain).getByText(/答對了 \+1 GPU/)).toBeTruthy();
  fireEvent.click(within(dialogAgain).getByRole("button", { name: "繼續" }));

  const after = JSON.parse(localStorage.getItem("monopoly-ai-save-v4")!);
  expect(after.players[0].gpu).toBe(before.players[0].gpu + 1);
  expect(after.bank).toBe(before.bank - 1);
  expect(after.players[0].stats.correct).toBe(1);
  expect(after.players.reduce((sum: number, p: { gpu: number }) => sum + p.gpu, 0) + after.bank).toBe(config.gpuTotal);
});

test("答錯後可開啟複習影片；繼續結算仍扣原罰則且不標記使用提示", async () => {
  render(<Game />);
  fireEvent.click(await screen.findByRole("button", { name: "擲骰" }));
  fireEvent.click(screen.getByRole("button", { name: /移動到題目・基礎，格位 1，/ }));

  const dialog = await screen.findByRole("dialog");
  const text = within(dialog).getByRole("heading", { level: 2 }).textContent ?? "";
  const question = questions.questions.find((q) => q.text === text)!;
  submitWrongQuiz(dialog, question);

  expect(within(dialog).getByText(/答錯了 −1 GPU/)).toBeTruthy();
  const review = within(dialog).getByRole("button", { name: "看影片複習" });
  fireEvent.click(review);
  expect(within(dialog).getByTitle(/^教學影片：/)).toBeTruthy();
  expect(within(dialog).getByRole("button", { name: "收起複習影片" })).toBeTruthy();

  fireEvent.click(within(dialog).getByRole("button", { name: "繼續" }));
  const after = JSON.parse(localStorage.getItem("monopoly-ai-save-v4")!);
  expect(after.players[0].gpu).toBe(config.initialGPU - config.wrongPenalty);
  expect(after.players[0].stats.wrong).toBe(1);
  expect(after.pending).toBeNull();
});

test("卡牌面板：卡圖、徽章、固定效果與解釋同屏，只有套用效果可按", async () => {
  render(<Game />);
  fireEvent.click(await screen.findByRole("button", { name: "擲骰" }));
  fireEvent.click(screen.getByRole("button", { name: /移動到機會，格位 5/ }));
  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getAllByRole("button")).toHaveLength(1);
  expect(within(dialog).getByText("機會卡")).toBeTruthy();
  expect(dialog.querySelector(".card-badge")?.textContent).toBe("機");
  const art = dialog.querySelector(".card-art img");
  expect(art?.getAttribute("src")).toMatch(/^\/assets\/cards\/card-meme-\d{2}\.webp$/);
  expect(within(dialog).queryByText(/圖：使用者提供 finish\.zip 卡面模板（課堂使用）/)).toBeNull();
  expect(within(dialog).getByText(/^固定效果：/)).toBeTruthy();
  expect(within(dialog).queryByText(/風險/)).toBeNull();

  fireEvent.click(within(dialog).getByRole("button", { name: "套用效果" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

test("命運卡面板：卡圖、命徽章與固定效果都看得到（無多餘 credit 文字），套用只呼叫一次", () => {
  const card = cards.cards.find((c) => c.deck === "fate" && c.status === "active") as Card;
  const onApply = vi.fn();
  render(<CardPanel card={card} deck="fate" onApply={onApply} />);
  const dialog = screen.getByRole("dialog");
  expect(within(dialog).getByText("命運卡")).toBeTruthy();
  expect(dialog.querySelector(".card-badge")?.textContent).toBe("命");
  const img = dialog.querySelector(".card-art img");
  expect(img?.getAttribute("src")).toBe(cardArt(card)?.path);
  expect(cardArt(card)?.path).toMatch(/\.webp$/);
  expect(within(dialog).queryByText(/圖：使用者提供 finish\.zip 卡面模板（課堂使用）/)).toBeNull();
  expect(within(dialog).getByText(card.explanation)).toBeTruthy();
  expect(within(dialog).getAllByRole("button")).toHaveLength(1);
  fireEvent.click(within(dialog).getByRole("button", { name: "套用效果" }));
  expect(onApply).toHaveBeenCalledTimes(1);
});

test("卡牌面板：開啟時焦點在套用效果，aria-live 朗讀標題、效果與解釋，圖片尺寸為直式卡面", () => {
  const card = cards.cards.find((c) => c.deck === "chance") as Card;
  render(<CardPanel card={card} deck="chance" onApply={() => {}} />);
  const dialog = screen.getByRole("dialog");
  expect(document.activeElement?.textContent).toBe("套用效果");
  const live = within(dialog).getByRole("status");
  expect(live.textContent).toContain(card.title);
  expect(live.textContent).toContain("固定效果");
  expect(live.textContent).toContain(card.explanation.slice(0, 20));
  const img = dialog.querySelector(".card-art img");
  expect(img?.getAttribute("width")).toBe("928");
  expect(img?.getAttribute("height")).toBe("1200");
});

test("完整流程：踩到命運格抽卡，套用效果後結算換手", async () => {
  render(<Game />);
  fireEvent.click(await screen.findByRole("button", { name: "擲骰" }));
  // 命運格在 15；手動選格走核心函式，不需要攝影機。
  fireEvent.click(screen.getByRole("button", { name: /移動到命運，格位 15/ }));

  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByText("命運卡")).toBeTruthy();
  const img = dialog.querySelector(".card-art img");
  expect(img?.getAttribute("src")).toMatch(/^\/assets\/cards\/card-meme-\d{2}\.webp$/);
  expect(within(dialog).queryByText(/圖：使用者提供 finish\.zip 卡面模板（課堂使用）/)).toBeNull();

  fireEvent.click(within(dialog).getByRole("button", { name: "套用效果" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(currentPlayerName()).toBe("玩家 2");
});

test("卡牌面板：卡圖載入失敗時隱藏圖片，文字與套用按鈕仍可用", () => {
  const card = cards.cards.find((c) => c.deck === "chance") as Card;
  const onApply = vi.fn();
  render(<CardPanel card={card} deck="chance" onApply={onApply} />);
  const dialog = screen.getByRole("dialog");
  const img = dialog.querySelector(".card-art img");
  expect(img).toBeTruthy();
  fireEvent.error(img as Element);
  expect(dialog.querySelector(".card-art img")).toBeNull();
  expect(within(dialog).getByText(card.title)).toBeTruthy();
  expect(within(dialog).getByText(/^固定效果：/)).toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: "套用效果" }));
  expect(onApply).toHaveBeenCalledTimes(1);
});

test("事件格：算力補給直接 +2 並換手", async () => {
  render(<Game />);
  fireEvent.click(await screen.findByRole("button", { name: "擲骰" }));
  fireEvent.click(screen.getByRole("button", { name: /移動到算力補給，格位 2/ }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(currentPlayerName()).toBe("玩家 2");
  expect(document.body.textContent).toContain("5 GPU");
});

test("CARD 存檔重新載入：回到同一張待套用卡，可直接套用", async () => {
  const base = attachBoard(
    createGame({ players: ["A", "B"], config, board, cards, seed: 42 }),
    board
  );
  const card = cards.cards[0];
  const inCard: GameState = {
    ...base,
    phase: PHASE.CARD,
    pending: { kind: "card", card, deck: "chance" },
  };
  storage.save(inCard);
  render(<Game />);
  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByRole("heading", { level: 2 }).textContent).toBe(card.title);

  fireEvent.click(within(dialog).getByRole("button", { name: "套用效果" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

test("破產結算：結束排名面板出現", async () => {
  const base = createGame({ players: ["A", "B"], config, board, cards, seed: 42 });
  const bankruptPlayers = base.players.map((player: Player) => ({ ...player, gpu: 1 }));
  const bankrupt: GameState = {
    ...base,
    phase: PHASE.QUIZ,
    pending: { kind: "quiz", question: questions.questions[0] },
    players: bankruptPlayers,
    bank: config.gpuTotal - bankruptPlayers.reduce((sum: number, player: Player) => sum + player.gpu, 0),
  };
  storage.save(bankrupt);
  storage.saveUndo([snapshotOf(bankrupt)]);
  render(<Game />);
  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByRole("heading", { level: 2 }).textContent).toBe(questions.questions[0].text);
  const wrongOption = questions.questions[0].options.find((option) => option.id !== questions.questions[0].correctOptionId)!;
  fireEvent.click(within(dialog).getByRole("button", { name: new RegExp(`^${wrongOption.id}．`) }));
  fireEvent.click(within(dialog).getByRole("button", { name: "送出答案" }));
  fireEvent.click(within(dialog).getByRole("button", { name: "繼續" }));
  const over = await screen.findByRole("dialog");
  expect(within(over).getByRole("heading", { level: 2 }).textContent).toBe("遊戲結束");
  expect(within(over).getByText(/錯題回顧/)).toBeTruthy();

  // 破產後可撤回最後一步：回到答題前，結束面板關閉。
  fireEvent.click(screen.getByRole("button", { name: "跳過特效" }));
  fireEvent.click(screen.getByRole("button", { name: "撤回" }));
  const back = await screen.findByRole("dialog");
  expect(within(back).getByRole("heading", { level: 2 }).textContent).toBe(questions.questions[0].text);
  expect(screen.queryByRole("heading", { name: "遊戲結束" })).toBeNull();
});

test("特效有圖示＋文字且可跳過，不阻塞結算", async () => {
  render(<Game />);
  fireEvent.click(await screen.findByRole("button", { name: "擲骰" }));
  fireEvent.click(screen.getByRole("button", { name: /移動到題目・基礎，格位 1，/ }));
  const dialog = await screen.findByRole("dialog");
  const text = within(dialog).getByRole("heading", { level: 2 }).textContent ?? "";
  const question = questions.questions.find((q) => q.text === text)!;
  submitQuiz(dialog, question);
  fireEvent.click(within(dialog).getByRole("button", { name: "繼續" }));

  const skip = await screen.findByRole("button", { name: "跳過特效" });
  expect(screen.getByText("✓ 答對")).toBeTruthy();
  fireEvent.click(skip);
  expect(screen.queryByRole("button", { name: "跳過特效" })).toBeNull();
  expect(currentPlayerName()).toBe("玩家 2");
});

test("玩家一律以編號稱呼，畫面無職業名稱", async () => {
  render(<Game />);
  await screen.findByText("玩家 1");
  expect(currentPlayerName()).toBe("玩家 1");
  expect(screen.getByText("玩家 2")).toBeTruthy();
  expect(document.body.textContent).not.toMatch(/工程師|設計師|記者|學生/);
});

test("玩家代表物的標記不使用退場的 token 命名", async () => {
  const { container } = render(<Game />);
  await screen.findByText("玩家 1");
  expect(currentPlayerName()).toBe("玩家 1");
  expect(container.querySelector(".tokens")).toBeNull();
  expect(container.innerHTML).not.toMatch(/token-/);
  const board = container.querySelector(".board");
  expect(board?.querySelector(".pieces .piece-dot")).not.toBeNull();
});

test("玩家卡與銀行以晶片形狀呈現 GPU，數字仍可讀", async () => {
  const { container } = render(<Game />);
  await screen.findByText("玩家 1");
  expect(currentPlayerName()).toBe("玩家 1");
  const chips = container.querySelectorAll(".pgpu .gpu-chip");
  expect(chips.length).toBe(config.playersMin + 1);
  expect(screen.getAllByText(/^3 GPU$/).length).toBe(config.playersMin + 1);
  expect(screen.queryByText(/銀行 21／30 GPU/)).toBeNull();
  openPlayerDetails();
  expect(screen.getByText(/銀行 21／30 GPU/)).toBeTruthy();
});

test("撤回：開局禁用並顯示原因，擲骰後可撤回且重新整理後仍在", async () => {
  const first = render(<Game />);
  const undo = await screen.findByRole("button", { name: "撤回" });
  expect(undo).toHaveProperty("disabled", true);
  expect(screen.getByText(/本回合沒有可撤回的步驟/)).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: "擲骰" }));
  fireEvent.click(screen.getByRole("button", { name: "跳過動畫" }));
  expect(screen.getByRole("button", { name: "撤回" })).toHaveProperty("disabled", false);
  expect(localStorage.getItem("monopoly-ai-undo-v4")).toBeTruthy();

  first.unmount();
  render(<Game />);
  const restored = await screen.findByRole("button", { name: "撤回" });
  expect(restored).toHaveProperty("disabled", false);
  fireEvent.click(restored);
  // 投骰與自動走格是兩步：先回到移動前，再回到擲骰前。
  expect(screen.getByRole("button", { name: "擲骰" })).toHaveProperty("disabled", true);
  fireEvent.click(screen.getByRole("button", { name: "撤回" }));
  expect(screen.getByRole("button", { name: "擲骰" })).toHaveProperty("disabled", false);
  expect(screen.getByRole("button", { name: "撤回" })).toHaveProperty("disabled", true);
});

test("結算後可撤回答題；下一位擲骰後封印上一回合", async () => {
  render(<Game />);
  fireEvent.click(await screen.findByRole("button", { name: "擲骰" }));
  fireEvent.click(screen.getByRole("button", { name: /移動到題目・基礎，格位 1，/ }));
  const question = await answerCurrentQuiz();

  // 特效播放中不可撤回，且不顯示動畫提示；跳過後才可撤回。
  expect(screen.getByRole("button", { name: "撤回" })).toHaveProperty("disabled", true);
  expect(document.getElementById("undo-reason")).toBeNull();
  expect(screen.queryByText(/動畫或特效播放中|動畫播放中/)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "跳過特效" }));
  expect(screen.getByRole("button", { name: "撤回" })).toHaveProperty("disabled", false);

  fireEvent.click(screen.getByRole("button", { name: "撤回" }));
  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByRole("heading", { level: 2 }).textContent).toBe(question!.text);

  // 再次結算完成玩家 1 回合，換手到玩家 2。
  await answerCurrentQuiz();
  fireEvent.click(screen.getByRole("button", { name: "跳過特效" }));

  // 玩家 2 擲骰後動畫播放中：撤回先暫停且不顯示動畫提示，避免動畫與回溯互相打架。
  fireEvent.click(screen.getByRole("button", { name: "擲骰" }));
  expect(screen.getByRole("button", { name: "撤回" })).toHaveProperty("disabled", true);
  expect(document.getElementById("undo-reason")).toBeNull();
  expect(screen.queryByText(/動畫或特效播放中|動畫播放中/)).toBeNull();
  expect(screen.getByRole("button", { name: "跳過動畫" })).toBeTruthy();
  expect(screen.getAllByText(/玩家 2/).length).toBeGreaterThan(0);
});

test("主存檔損壞時一併丟棄撤回記錄，不會還原到上一局", async () => {
  const stale = attachBoard(createGame({ players: ["A", "B"], config, board, cards, seed: 7 }), board);
  storage.saveUndo([snapshotOf(stale)]);
  storage.save(stale);
  // 主存檔 schema 不符（模擬舊版或半損存檔）：撤回堆疊不得單獨存活。
  localStorage.setItem("monopoly-ai-save-v4", JSON.stringify({ players: [] }));

  render(<Game />);
  await screen.findByText("玩家 1");
  expect(currentPlayerName()).toBe("玩家 1");
  expect(screen.getByRole("button", { name: "撤回" })).toHaveProperty("disabled", true);
  expect(localStorage.getItem("monopoly-ai-undo-v4")).toBeNull();
});

test("全幅舞台：棋盤在舞台容器內，回合資訊與玩家卡是獨立浮層", async () => {
  render(<Game />);
  await screen.findByText("玩家 1");
  const stage = document.querySelector(".stage");
  const game = document.querySelector(".game");
  const hud = document.querySelector(".hud");
  expect(stage).toBeTruthy();
  expect(game).toBeTruthy();
  expect(hud).toBeTruthy();
  // jsdom 沒有 WebGL，舞台內是 2D 降級棋盤；HUD 與棋盤同層，不佔棋盤寬度。
  expect(stage!.querySelector(".board")).toBeTruthy();
  expect(stage!.closest(".game")).toBe(game);
  expect(hud!.querySelector(".turn-banner")).toBeTruthy();
  expect(hud!.querySelector(".player-hud")).toBeTruthy();
  // 行動列是另一個浮層，不塞在棋盤卡片內。
  const action = document.querySelector(".action-zone");
  expect(action).toBeTruthy();
  expect(action!.closest(".stage")).toBeNull();
});
