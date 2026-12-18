// @vitest-environment jsdom
// Vitest + Testing Library：教學影片提示、折半獎勵顯示與答錯後複習影片。
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import QuizPanel from "../components/QuizPanel";
import type { Question, QuizAnswer } from "../lib/types";
import { findVideo, videoEmbedUrl } from "../lib/videos";

afterEach(cleanup);

const choice: Question = {
  id: "q-hint-choice",
  kind: "choice",
  level: 2,
  topic: "privacy",
  text: "免費 App 要求通訊錄權限才給用，你會怎麼做？",
  options: [
    { id: "A", label: "先同意再說" },
    { id: "B", label: "拒絕並找替代方案" },
    { id: "C", label: "分享給所有朋友" },
    { id: "D", label: "關閉網路後再同意" },
  ],
  correctOptionId: "B",
  hint: "只要求完成任務所必需的資料。",
  explanation: "權限應與功能相符。",
  sdg: "10",
  videoId: "v05",
};

const video = findVideo("v05")!;

function renderPanel({
  question = choice,
  reward = 2,
  hintUsed,
  onAnswer = vi.fn(),
  onHintUsed = vi.fn(),
}: {
  question?: Question;
  reward?: number;
  hintUsed?: boolean;
  onAnswer?: (answer: QuizAnswer) => void;
  onHintUsed?: () => void;
} = {}) {
  const pending = hintUsed === undefined
    ? { kind: "quiz" as const, question }
    : { kind: "quiz" as const, question, hintUsed };
  render(
    <QuizPanel
      pending={pending}
      reward={reward}
      wrongPenalty={1}
      wagerMultiplier={2}
      onAnswer={onAnswer}
      onHintUsed={onHintUsed}
    />
  );
  return { dialog: screen.getByRole("dialog"), onAnswer, onHintUsed };
}

test("作答前：顯示看影片提示按鈕與折半說明，尚未開啟時維持全額獎勵", () => {
  const { dialog } = renderPanel();
  const hintButton = within(dialog).getByRole("button", { name: "看影片提示" });
  expect(hintButton).toHaveAttribute("aria-expanded", "false");
  expect(within(dialog).getByText("看完仍可作答；答對獎勵減半（四捨五入）。")).toBeTruthy();
  expect(within(dialog).getByText(/答對 \+2 GPU・答錯 −1 GPU/)).toBeTruthy();
  expect(within(dialog).getByText(/答對 \+4 GPU・答錯 −2 GPU/)).toBeTruthy();
  expect(within(dialog).queryByTitle(`教學影片：${video.title}`)).toBeNull();
});

test("開啟影片提示：展開文字提示與 YouTube 嵌入片段、通知已使用並改顯示折半獎勵", () => {
  const { dialog, onHintUsed } = renderPanel();
  const hintButton = within(dialog).getByRole("button", { name: "看影片提示" });

  fireEvent.click(hintButton);

  expect(onHintUsed).toHaveBeenCalledTimes(1);
  expect(hintButton).toHaveAttribute("aria-expanded", "true");
  expect(hintButton).toHaveTextContent("收起影片提示");
  const panel = within(dialog).getByRole("region", { name: "教學影片提示" });
  expect(within(panel).getByText(/只要求完成任務所必需的資料。/)).toBeTruthy();
  const iframe = within(panel).getByTitle(`教學影片：${video.title}`);
  expect(iframe.tagName).toBe("IFRAME");
  expect(iframe.getAttribute("src")).toBe(videoEmbedUrl(video));
  expect(iframe.getAttribute("src")).toContain("youtube.com/embed/n5wU4W7FYjQ");
  expect(iframe.getAttribute("src")).toContain("start=5038");
  expect(iframe.getAttribute("src")).toContain("end=5327");
  expect(within(panel).getByRole("link", { name: video.title }).getAttribute("href")).toBe(video.url);

  // 折半顯示：穩健 2→1、加碼 4→2；提示註記同步更新。
  expect(within(dialog).getByText(/答對 \+1 GPU・答錯 −1 GPU/)).toBeTruthy();
  expect(within(dialog).getByText(/答對 \+2 GPU・答錯 −2 GPU/)).toBeTruthy();
  expect(within(dialog).getByText(/穩健 \+1 GPU／加碼 \+2 GPU/)).toBeTruthy();
  expect(within(dialog).getAllByText(/^答對 \+1 GPU$/).length).toBeGreaterThan(0);

  // 收起後獎勵仍維持折半；再次展開不重複通知。
  fireEvent.click(hintButton);
  expect(within(dialog).queryByTitle(`教學影片：${video.title}`)).toBeNull();
  expect(within(dialog).getByText(/答對 \+1 GPU・答錯 −1 GPU/)).toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: "再看影片提示" }));
  expect(onHintUsed).toHaveBeenCalledTimes(1);
  expect(within(dialog).getByTitle(`教學影片：${video.title}`)).toBeTruthy();
});

test("折半四捨五入：獎勵 3 顯示穩健 +2、加碼 +3，結果與回傳策略一致", () => {
  const { dialog, onAnswer } = renderPanel({ reward: 3 });
  fireEvent.click(within(dialog).getByRole("button", { name: "看影片提示" }));

  expect(within(dialog).getByText(/穩健 \+2 GPU／加碼 \+3 GPU/)).toBeTruthy();
  expect(within(dialog).getByText(/答對 \+2 GPU・答錯 −1 GPU/)).toBeTruthy();
  expect(within(dialog).getByText(/答對 \+3 GPU・答錯 −2 GPU/)).toBeTruthy();

  fireEvent.click(within(dialog).getByRole("radio", { name: /算力加碼/ }));
  expect(within(dialog).getByText(/目前是算力加碼：答對 \+3 GPU，答錯 −2 GPU。/)).toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: /^B．/ }));
  fireEvent.click(within(dialog).getByRole("button", { name: "送出答案" }));

  expect(within(dialog).getByText("✅ 加碼答對 +3 GPU")).toBeTruthy();
  expect(within(dialog).getByText(/獎勵減半後為 \+3 GPU（四捨五入）/)).toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: "繼續" }));
  expect(onAnswer).toHaveBeenCalledWith({ correct: true, given: "B", revealed: false, wager: true });
});

test("重新載入已有 pending.hintUsed：直接以折半狀態呈現，展開影片不重複通知", () => {
  const { dialog, onHintUsed } = renderPanel({ hintUsed: true });

  expect(within(dialog).getByRole("button", { name: "再看影片提示" })).toBeTruthy();
  expect(within(dialog).getByText(/已使用影片提示：答對獎勵減半/)).toBeTruthy();
  expect(within(dialog).getByText(/答對 \+1 GPU・答錯 −1 GPU/)).toBeTruthy();
  expect(onHintUsed).not.toHaveBeenCalled();

  fireEvent.click(within(dialog).getByRole("button", { name: "再看影片提示" }));
  expect(within(dialog).getByTitle(`教學影片：${video.title}`)).toBeTruthy();
  expect(onHintUsed).not.toHaveBeenCalled();
  expect(within(dialog).getByText(/答對 \+1 GPU・答錯 −1 GPU/)).toBeTruthy();
});

test("答錯後可選擇播放複習影片，來回切換不改變已送出的罰則與作答", () => {
  const { dialog, onAnswer, onHintUsed } = renderPanel();

  fireEvent.click(within(dialog).getByRole("button", { name: /^A．/ }));
  fireEvent.click(within(dialog).getByRole("button", { name: "送出答案" }));

  expect(within(dialog).getByText("❌ 答錯了 −1 GPU")).toBeTruthy();
  expect(within(dialog).queryByRole("button", { name: "看影片提示" })).toBeNull();
  expect(within(dialog).queryByTitle(`教學影片：${video.title}`)).toBeNull();

  const reviewButton = within(dialog).getByRole("button", { name: "看影片複習" });
  expect(reviewButton).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(reviewButton);
  expect(reviewButton).toHaveAttribute("aria-expanded", "true");
  expect(reviewButton).toHaveTextContent("收起複習影片");
  const iframe = within(dialog).getByTitle(`教學影片：${video.title}`);
  expect(iframe.getAttribute("src")).toBe(videoEmbedUrl(video));
  expect(within(dialog).getByText("❌ 答錯了 −1 GPU")).toBeTruthy();
  expect(onHintUsed).not.toHaveBeenCalled();

  fireEvent.click(reviewButton);
  expect(within(dialog).queryByTitle(`教學影片：${video.title}`)).toBeNull();

  fireEvent.click(within(dialog).getByRole("button", { name: "繼續" }));
  expect(onAnswer).toHaveBeenCalledWith({ correct: false, given: "A", revealed: false, wager: false });
});

test("答對與直接看答案不顯示複習影片按鈕", () => {
  const correct = renderPanel();
  fireEvent.click(within(correct.dialog).getByRole("button", { name: /^B．/ }));
  fireEvent.click(within(correct.dialog).getByRole("button", { name: "送出答案" }));
  expect(within(correct.dialog).getByText("✅ 答對了 +2 GPU")).toBeTruthy();
  expect(within(correct.dialog).queryByRole("button", { name: "看影片複習" })).toBeNull();
  cleanup();

  const revealed = renderPanel();
  fireEvent.click(within(revealed.dialog).getByRole("button", { name: "直接看答案" }));
  expect(within(revealed.dialog).getByText("📖 一起看答案（不計分）")).toBeTruthy();
  expect(within(revealed.dialog).queryByRole("button", { name: "看影片複習" })).toBeNull();
});

test("影片 id 查無資料時仍可展開文字提示，只是不顯示播放器", () => {
  const unknown: Question = { ...choice, id: "q-hint-unknown", videoId: "v-unknown" };
  const { dialog } = renderPanel({ question: unknown });
  fireEvent.click(within(dialog).getByRole("button", { name: "看影片提示" }));

  const panel = within(dialog).getByRole("region", { name: "教學影片提示" });
  expect(within(panel).getByText(/只要求完成任務所必需的資料。/)).toBeTruthy();
  expect(within(panel).queryByTitle(/^教學影片：/)).toBeNull();
});
