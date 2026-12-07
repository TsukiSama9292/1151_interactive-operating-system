// @vitest-environment jsdom
// Vitest + Testing Library：棋盤格位、鍵盤巡覽與答案正規化（工單 03）
import { describe, expect, test, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import Board from "../components/Board";
import { board } from "../lib/data";
import { normalize, ringCell } from "../lib/ui";

describe("介面純函式", () => {
  test("ringCell 把 24 格映射到 7×7 外圈", () => {
    expect(ringCell(0, board.size)).toEqual({ row: 6, col: 0 });
    expect(ringCell(6, board.size)).toEqual({ row: 6, col: 6 });
    expect(ringCell(12, board.size)).toEqual({ row: 0, col: 6 });
    expect(ringCell(18, board.size)).toEqual({ row: 0, col: 0 });
    expect(ringCell(23, board.size)).toEqual({ row: 5, col: 0 });
  });

  test("normalize 去除大小寫、標點與全形", () => {
    expect(normalize("  ＡＩ！ ")).toBe("ai");
    expect(normalize("生成式ＡＩ")).toBe("生成式ai");
  });
});

describe("棋盤元件", () => {
  test("格位有角色與可讀標籤，點擊呼叫手動選格", () => {
    const onSelect = vi.fn();
    render(<Board board={board} players={[]} enabled onSelect={onSelect} />);
    const tile = screen.getByRole("button", { name: "移動到填空格，格位 1" });
    expect(tile.getAttribute("aria-disabled")).toBe("false");
    fireEvent.click(tile);
    expect(onSelect).toHaveBeenCalledWith(1);
  });

  test("disabled 時點擊不觸發選格", () => {
    const onSelect = vi.fn();
    render(<Board board={board} players={[]} enabled={false} onSelect={onSelect} />);
    fireEvent.click(screen.getByRole("button", { name: "移動到填空格，格位 1" }));
    expect(onSelect).not.toHaveBeenCalled();
  });

  test("方向鍵移動焦點，Enter 選格", () => {
    const onSelect = vi.fn();
    render(<Board board={board} players={[]} enabled onSelect={onSelect} />);
    const first = screen.getByRole("button", { name: "移動到填空格，格位 1" });
    first.focus();
    fireEvent.keyDown(first, { key: "ArrowRight" });
    const next = screen.getByRole("button", { name: "移動到算力站，格位 2" });
    expect(document.activeElement).toBe(next);
    fireEvent.keyDown(next, { key: "Enter" });
    expect(onSelect).toHaveBeenCalledWith(2);
  });
});
