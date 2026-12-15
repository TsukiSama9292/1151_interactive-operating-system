// @vitest-environment jsdom
// Vitest + Testing Library：合作危機面板與共享風險計量表（工單 04）。
import { expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach } from "vitest";
import CrisisPanel from "../components/CrisisPanel";
import RiskMeter from "../components/RiskMeter";
import type { Crisis } from "../lib/types";

afterEach(cleanup);

const crisis: Crisis = {
  id: "crisis-demo",
  title: "深偽假新聞擴散",
  scenario: "一段深偽影片在群組瘋傳，全桌要決定怎麼處理。",
  relatedCardIds: ["card-23-01"],
  imageId: null,
  lesson: "先停止擴散，再查證來源。",
  options: [
    { id: "A", label: "先轉發再說", correct: false, outcome: "傷害擴大。" },
    { id: "B", label: "標示未查證並查來源", correct: true, outcome: "危機化解。" },
    { id: "C", label: "開直播再播一次", correct: false, outcome: "曝光更高。" },
  ],
};

test("危機面板：三個選項、情境與 aria-live 結果都在", () => {
  render(<CrisisPanel crisis={crisis} onResolve={() => {}} />);
  const dialog = screen.getByRole("dialog");
  expect(dialog.textContent).toContain("深偽假新聞擴散");
  expect(dialog.textContent).toContain("一段深偽影片");
  expect(screen.getAllByRole("button", { name: /^[ABC]．/ })).toHaveLength(3);
  expect(dialog.querySelector('[role="status"][aria-live="polite"]')).toBeTruthy();
});

test("危機面板：送出前只確認選擇，不提前揭露後果；送出才把選項交給核心", () => {
  const onResolve = vi.fn();
  render(<CrisisPanel crisis={crisis} onResolve={onResolve} />);
  fireEvent.click(screen.getByRole("button", { name: /^B．/ }));
  expect(screen.queryByText("危機化解。")).toBeNull();
  expect(screen.queryByText("傷害擴大。")).toBeNull();
  const live = document.querySelector('[role="status"][aria-live="polite"]');
  expect(live?.textContent).toContain("你選了 B．");
  expect(live?.textContent).not.toContain("危機化解。");
  expect(document.querySelector(".crisis-reveal .card-choice-made")?.textContent).toMatch(/^你選了 B．/);
  expect(onResolve).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: "送出全桌決定" }));
  expect(onResolve).toHaveBeenCalledWith("B");
});

test("危機面板：初始焦點在第一個選項，Tab 在對話框內循環", () => {
  render(<CrisisPanel crisis={crisis} onResolve={() => {}} />);
  const buttons = screen.getAllByRole("button");
  expect(document.activeElement).toBe(buttons[0]);
  const last = buttons[buttons.length - 1];
  (last as HTMLElement).focus();
  fireEvent.keyDown(last, { key: "Tab" });
  expect(document.activeElement).toBe(buttons[0]);
});

test("危機面板：未選選項時不能送出", () => {
  render(<CrisisPanel crisis={crisis} onResolve={() => {}} />);
  const submit = screen.getByRole("button", { name: "送出全桌決定" }) as HTMLButtonElement;
  expect(submit.disabled).toBe(true);
});

test("風險計量表：0–6 數值、5 時警告、滿 6 不重複警告", () => {
  const { rerender } = render(<RiskMeter risk={5} max={6} />);
  const meter = screen.getByRole("meter");
  expect(meter.getAttribute("aria-valuenow")).toBe("5");
  expect(meter.getAttribute("aria-valuemax")).toBe("6");
  expect(screen.getByText(/即將觸發合作危機/)).toBeTruthy();

  rerender(<RiskMeter risk={4} max={6} />);
  expect(screen.queryByText(/即將觸發合作危機/)).toBeNull();

  rerender(<RiskMeter risk={6} max={6} />);
  expect(screen.queryByText(/即將觸發合作危機/)).toBeNull();
  expect(screen.getByText("6／6")).toBeTruthy();
});
