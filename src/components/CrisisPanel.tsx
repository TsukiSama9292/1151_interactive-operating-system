"use client";

import { useState } from "react";
import type { Crisis } from "../lib/types";
import { cardAssetFor } from "../lib/card-assets";
import { useDialogFocus } from "./useDialogFocus";

interface CrisisPanelProps {
  crisis: Crisis;
  onResolve: (optionId: string) => void;
}

// 合作危機：全桌看同一個情境，三個治理選項中選一個；送出前只確認選擇，
// 後果與解析交由結算後的橫幅公布，避免事先看到答案。
export default function CrisisPanel({ crisis, onResolve }: CrisisPanelProps) {
  const dialog = useDialogFocus();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [artFailed, setArtFailed] = useState(false);
  const selected = crisis.options.find((option) => option.id === selectedId) ?? null;
  const art = cardAssetFor(crisis.imageId);
  const showArt = art !== null && !artFailed;

  return (
    <div className="modal">
      <div className="modal-card crisis-card" role="dialog" aria-modal="true" aria-labelledby="crisis-title" ref={dialog}>
        <p className="quiz-meta">
          <span className="crisis-badge">🤝 合作危機</span>
          <span>全桌一起決定</span>
        </p>
        <h2 id="crisis-title">{crisis.title}</h2>

        <div className="crisis-art">
          {showArt ? (
            <>
              {/* 危機圖共用卡牌原創示意圖；caption 明確標示為情境示意。 */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={art.path}
                alt={`${crisis.title} 的情境示意圖`}
                width="640"
                height="360"
                loading="lazy"
                onError={() => setArtFailed(true)}
              />
              <p className="card-credit">圖：{art.credit}（情境示意）</p>
            </>
          ) : (
            <div className="card-art-fallback" role="img" aria-label={`${crisis.title} 的原創情境示意圖`}>
              <span aria-hidden="true">🤝</span>
              <strong>{crisis.title}</strong>
              <small>{art ? `圖：${art.credit}` : "圖：本專案原創情境示意"}</small>
            </div>
          )}
        </div>

        <p className="crisis-scenario">{crisis.scenario}</p>

        <div className="crisis-options" role="group" aria-label="選一個治理做法">
          {crisis.options.map((option) => (
            <button
              key={option.id}
              className={`card-option${selectedId === option.id ? " selected" : ""}`}
              type="button"
              aria-pressed={selectedId === option.id}
              onClick={() => setSelectedId(option.id)}
            >
              <span className="card-option-label">{option.id}．{option.label}</span>
            </button>
          ))}
        </div>

        <p className="sr-only" role="status" aria-live="polite">
          {selected ? `你選了 ${selected.id}．${selected.label}，送出後公布後果與解析。` : ""}
        </p>

        {selected && (
          <div className="crisis-reveal">
            <p className="card-choice-made">你選了 {selected.id}．{selected.label}</p>
            <p className="crisis-hint">後果與解析會在送出後公布，先別急著說服全桌。</p>
          </div>
        )}

        <div className="modal-actions">
          <button
            className="btn primary"
            type="button"
            disabled={!selected}
            onClick={() => selected && onResolve(selected.id)}
          >
            送出全桌決定
          </button>
        </div>
      </div>
    </div>
  );
}
