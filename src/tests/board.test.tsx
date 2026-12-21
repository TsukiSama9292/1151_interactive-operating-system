// @vitest-environment jsdom
// Vitest + Testing Library：棋盤格位、鍵盤巡覽與選擇題判定（20 格版）
import { describe, expect, test, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import Board from "../components/Board";
import { board } from "../lib/data";
import { isCorrectAnswer, ringCell } from "../lib/ui";
import type { Question } from "../lib/types";

describe("介面純函式", () => {
  test("ringCell 把 20 格映射到 6x6 外圈（GO 右下、順時針）", () => {
    // index 0 GO 右下，沿下邊往左
    expect(ringCell(0, board.size)).toEqual({ row: 5, col: 5 });
    expect(ringCell(5, board.size)).toEqual({ row: 5, col: 0 });
    // 左邊往上：監獄在左上
    expect(ringCell(10, board.size)).toEqual({ row: 0, col: 0 });
    // 上邊往右：命運在右上
    expect(ringCell(15, board.size)).toEqual({ row: 0, col: 5 });
    // 右邊往下回到起點前一格
    expect(ringCell(19, board.size)).toEqual({ row: 4, col: 5 });
    // 逐格對照表（index → row,col）
    const expected: Record<number, [number, number]> = {
      0: [5,5], 1: [5,4], 2: [5,3], 3: [5,2], 4: [5,1], 5: [5,0],
      6: [4,0], 7: [3,0], 8: [2,0], 9: [1,0], 10: [0,0],
      11: [0,1], 12: [0,2], 13: [0,3], 14: [0,4], 15: [0,5],
      16: [1,5], 17: [2,5], 18: [3,5], 19: [4,5],
    };
    for (const [idx, [r, c]] of Object.entries(expected)) {
      expect(ringCell(Number(idx), board.size), `格 ${idx}`).toEqual({ row: r, col: c });
    }
    // 全部 20 格不重複且落在外圈
    const cells = new Set(board.tiles.map((t) => {
      const c = ringCell(t.index, board.size);
      return `${c.row}-${c.col}`;
    }));
    expect(cells.size).toBe(20);
  });

  test("isCorrectAnswer 以選項 id 判定、忽略空白與大小寫，不接受其他選項", () => {
    const question = {
      id: "q-board-choice",
      kind: "choice",
      level: 1,
      topic: "ai-basics",
      text: "測試題目",
      options: [
        { id: "A", label: "選項甲" },
        { id: "B", label: "選項乙" },
      ],
      correctOptionId: "B",
      hint: "測試提示",
      explanation: "測試解析",
      videoId: "v01",
    } satisfies Question;
    expect(isCorrectAnswer(question, "B")).toBe(true);
    expect(isCorrectAnswer(question, " b ")).toBe(true);
    expect(isCorrectAnswer(question, "A")).toBe(false);
    expect(isCorrectAnswer(question, "")).toBe(false);
  });
});

describe("棋盤元件", () => {
  test("格位有角色與可讀標籤，點擊呼叫手動選格；中央由整張地圖背景呈現", () => {
    const onSelect = vi.fn();
    const { container } = render(<Board board={board} players={[]} enabled onSelect={onSelect} />);
    const tile = screen.getByRole("button", { name: /移動到題目・基礎，格位 1，/ });
    expect(tile.getAttribute("aria-disabled")).toBe("false");
    fireEvent.click(tile);
    expect(onSelect).toHaveBeenCalledWith(1);
    expect(container.querySelector(".board-map-img")?.getAttribute("src")).toBe("/assets/board-map.webp");
    expect(screen.getByLabelText("AI 通識教育棋盤中央")).toBeTruthy();
  });

  test("disabled 時點擊不觸發選格", () => {
    const onSelect = vi.fn();
    render(<Board board={board} players={[]} enabled={false} onSelect={onSelect} />);
    fireEvent.click(screen.getByRole("button", { name: /移動到題目・基礎，格位 1，/ }));
    expect(onSelect).not.toHaveBeenCalled();
  });

  test("20 格以整張地圖為底：單一背景圖、副標與棋子仍在，名稱保留 sr-only 與 aria-label", () => {
    const players = [{ id: "p1", name: "玩家 1", gpu: 3, position: 1, skipTurns: 0 }] as never;
    const { container } = render(
      <Board board={board} players={players} enabled onSelect={vi.fn()} questionReward={{ "1": 1, "2": 2, "3": 3 }} />,
    );
    const bg = container.querySelector<HTMLImageElement>(".board-map-img");
    expect(bg?.getAttribute("src")).toBe("/assets/board-map.webp");
    expect(bg?.getAttribute("alt")).toBe("");
    const tile1 = screen.getByRole("button", { name: /移動到題目・基礎，格位 1，\+1 GPU/ });
    expect(tile1.querySelector(".tile-art-img")).toBeNull();
    expect(tile1.querySelector(".sub")?.textContent).toBe("+1 GPU");
    expect(tile1.querySelector(".label.sr-only")?.textContent).toBe("題目・基礎");
    expect(tile1.querySelector(".piece-dot")?.textContent).toBe("1");
    // 每格熱區仍可定位（data-index 0..19 齊備）
    for (let i = 0; i < 20; i++) {
      expect(container.querySelector(`.tile[data-index="${i}"]`), `格 ${i} 熱區`).toBeTruthy();
    }
  });

  test("整圖載入失敗時退回圖示與可見名稱與中央晶片島，棋盤不空白", () => {
    const { container } = render(<Board board={board} players={[]} enabled onSelect={vi.fn()} />);
    const bg = container.querySelector(".board-map-img");
    expect(bg).toBeTruthy();
    fireEvent.error(bg as Element);
    expect(container.querySelector(".board-map-img")).toBeNull();
    const tile2 = screen.getByRole("button", { name: /移動到算力補給，格位 2/ });
    expect(tile2.classList.contains("has-art")).toBe(false);
    expect(tile2.querySelector(".label")?.textContent).toBe("算力補給");
    expect(tile2.querySelector(".label")?.classList.contains("sr-only")).toBe(false);
    expect(tile2.querySelector(".tile-icon")).toBeTruthy();
    expect(screen.getByAltText("AI 晶片島：資料中心、綠能、圖書館與六大 AI 主題")).toBeTruthy();
  });

  test("方向鍵以螢幕方向巡覽，Enter 選格（下邊向左，故向左鍵前往下一格）", () => {
    const onSelect = vi.fn();
    render(<Board board={board} players={[]} enabled onSelect={onSelect} />);
    const first = screen.getByRole("button", { name: /移動到題目・基礎，格位 1，/ });
    first.focus();
    // 格 1 在 row5,col4；螢幕左鍵應到 col3 即格 2
    fireEvent.keyDown(first, { key: "ArrowLeft" });
    const next = screen.getByRole("button", { name: /移動到算力補給，格位 2/ });
    expect(document.activeElement).toBe(next);
    fireEvent.keyDown(next, { key: "Enter" });
    expect(onSelect).toHaveBeenCalledWith(2);
    // 螢幕右鍵回到格 1
    next.focus();
    fireEvent.keyDown(next, { key: "ArrowRight" });
    expect(document.activeElement).toBe(first);
    // 上鍵：格 1 同欄（col4）中間是內圈，無外圈鄰格 → 焦點不動
    first.focus();
    fireEvent.keyDown(first, { key: "ArrowUp" });
    expect(document.activeElement).toBe(first);
  });
});
