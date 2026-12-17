"use client";

import { useEffect, useRef } from "react";

// 模態對話框的鍵盤隔離：聚焦第一個可操作元素，Tab 在對話框內循環。
// 背景控制項不進 Tab 順序，避免 aria-modal 與實際焦點行為不一致。
export function useDialogFocus(focusFirst = true) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const focusables = () =>
      Array.from(
        root.querySelectorAll<HTMLElement>(
          "button:not([disabled]), input:not([disabled]), select:not([disabled]), a[href], [tabindex]:not([tabindex='-1'])"
        )
      );

    if (focusFirst) focusables()[0]?.focus();

    function onKey(event: KeyboardEvent) {
      if (event.key !== "Tab") return;
      const items = focusables();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    root.addEventListener("keydown", onKey);
    return () => root.removeEventListener("keydown", onKey);
  }, [focusFirst]);

  return ref;
}
