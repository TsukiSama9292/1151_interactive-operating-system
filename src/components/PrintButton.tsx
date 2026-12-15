"use client";

// 列印按鈕：只在 client 端呼叫 window.print()，列印樣式會隱藏按鈕本身。
export default function PrintButton() {
  return (
    <button className="btn" type="button" onClick={() => window.print()}>
      列印素材
    </button>
  );
}
