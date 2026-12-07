// @vitest-environment jsdom
// 工單 01：驗證 Testing Library 真的能渲染 React 元件
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Home from "../app/page";

describe("首頁骨架", () => {
  it("顯示專案標題", () => {
    render(<Home />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("大富翁");
  });
});
