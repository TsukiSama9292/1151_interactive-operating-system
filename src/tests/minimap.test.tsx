// @vitest-environment jsdom
// Vitest + Testing Library：小地圖（工單 07）— 只檢視、落點才移動、方向鍵導覽。
import { beforeEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import Minimap from "../components/Minimap";
import { board, cards, config, crises } from "../lib/data";
import { attachBoard, createGame } from "../lib/core";
import { TILE_ICONS } from "../lib/ui";

function state() {
  const game = attachBoard(createGame({ players: ["玩家 1", "玩家 2"], config, board, cards, crises, seed: 7 }), board);
  game.players[1].position = 3;
  game.turnIndex = 0;
  return game;
}

beforeEach(() => {
  cleanup();
});

test("小地圖顯示全部 20 格、格位名稱與所有代表物編號", () => {
  const game = state();
  const { container } = render(
    <Minimap board={board} players={game.players} turnIndex={0} moveTarget={null} onInspect={() => {}} onMove={() => {}} />
  );

  const cells = screen.getAllByRole("button");
  expect(cells).toHaveLength(20);
  expect(screen.getByRole("button", { name: /檢視 GO，格位 0，玩家 1 在此/ })).toBeTruthy();
  expect(screen.getByRole("button", { name: /檢視 題目・進階，格位 3，玩家 2 在此/ })).toBeTruthy();

  const go = screen.getByRole("button", { name: /格位 0(，|$)/ });
  expect(within(go).getByText("1")).toBeTruthy();
  const quiz = screen.getByRole("button", { name: /格位 3(，|$)/ });
  expect(within(quiz).getByText("2")).toBeTruthy();
  expect(container.querySelectorAll(".mini-piece.current")).toHaveLength(1);
  expect(screen.getByText("小地圖")).toBeTruthy();

  // 型別同時以圖示傳達，不讓色盲玩家只能靠顏色辨識。
  expect(container.querySelectorAll(".mini-icon")).toHaveLength(board.tiles.length);
  for (const tile of board.tiles) {
    const cell = screen.getByRole("button", { name: new RegExp(`格位 ${tile.index}(，|$)`) });
    expect(within(cell).getByText(TILE_ICONS[tile.type])).toBeTruthy();
  }
});

test("點非落點只檢視、不移動；點骰子落點才呼叫移動", () => {
  const game = state();
  const inspect = vi.fn();
  const move = vi.fn();
  render(
    <Minimap board={board} players={game.players} turnIndex={0} moveTarget={3} onInspect={inspect} onMove={move} />
  );

  fireEvent.click(screen.getByRole("button", { name: /格位 5(，|$)/ }));
  expect(inspect).toHaveBeenLastCalledWith(5);
  expect(move).not.toHaveBeenCalled();

  // 骰子落點在無障礙名稱中標明可移動，避免螢幕閱讀器使用者誤解。
  const target = screen.getByRole("button", { name: /格位 3(，|$)/ });
  expect(target.getAttribute("aria-label")).toContain("按 Enter 移動代表物");
  fireEvent.click(target);
  expect(inspect).toHaveBeenLastCalledWith(3);
  expect(move).toHaveBeenCalledWith(3);
});

test("方向鍵在格位間移動焦點，Enter 由按鈕原生選取", () => {
  const game = state();
  const inspect = vi.fn();
  render(
    <Minimap board={board} players={game.players} turnIndex={0} moveTarget={null} onInspect={inspect} onMove={() => {}} />
  );

  const start = screen.getByRole("button", { name: /格位 0(，|$)/ });
  start.focus();
  fireEvent.keyDown(start, { key: "ArrowLeft" });
  expect(document.activeElement).toBe(screen.getByRole("button", { name: /格位 1(，|$)/ }));

  fireEvent.click(document.activeElement!);
  expect(inspect).toHaveBeenCalledWith(1);
});
