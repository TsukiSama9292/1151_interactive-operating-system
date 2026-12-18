"use client";

import { useEffect, useRef, useState } from "react";
import type { Card, CardEffect, CardRoll } from "../lib/types";
import { cardArt } from "../lib/card-assets";
import { useDialogFocus } from "./useDialogFocus";

interface CardPanelProps {
  card: Card;
  deck: string;
  /** 依目前遊戲種子預覽所選選項這次會抽到的隨機結果（不推進狀態）。 */
  rollOutcome: (optionId: string) => CardRoll;
  onChoose: (optionId: string) => void;
}

const FACT_LABELS: Record<string, string> = {
  verified: "✅ 已查證",
  meme: "🌀 網路迷因",
  unsettled: "⚠️ 未定案",
  "ai-generated": "🤖 AI 生成",
};

const KIND_LABELS: Record<string, string> = {
  press: "新聞照片",
  meme: "網路迷因",
  screenshot: "介面截圖",
  "ai-generated": "AI 生成",
  original: "原創示意",
};

/** 效果晶片：只顯示非零項（GPU 金色、風險紅色；負風險為降低風險用綠色），零效果顯示中性標籤。 */
function effectChips(effect: CardEffect) {
  const e = effect ?? {};
  const chips = [];
  if (e.gpu) {
    chips.push(
      <span key="gpu" className={`effect-chip ${e.gpu > 0 ? "gpu" : "gpu-down"}`}>
        GPU {e.gpu > 0 ? `+${e.gpu}` : e.gpu}
      </span>
    );
  }
  if (e.risk) {
    chips.push(
      <span key="risk" className={`effect-chip ${e.risk > 0 ? "risk" : "risk-down"}`}>
        風險 {e.risk > 0 ? `+${e.risk}` : `−${Math.abs(e.risk)}`}
      </span>
    );
  }
  return chips.length ? chips : [<span key="none" className="effect-chip none">無直接效果</span>];
}

// 情境抉擇卡：先看情境與三個選項，選完才隨機抽出結果並揭示事實、出處與討論提示。
export default function CardPanel({ card, deck, rollOutcome, onChoose }: CardPanelProps) {
  const dialog = useDialogFocus();
  const revealRef = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<CardRoll | null>(null);
  const [artFailed, setArtFailed] = useState(false);
  const art = cardArt(card);
  const showArt = art !== null && !artFailed;

  // 選項按鈕在選擇後卸載；把焦點移到揭示區，Tab 焦點圈才不會掉回背景。
  useEffect(() => {
    if (selected) revealRef.current?.focus();
  }, [selected]);

  return (
    <div className="modal">
      <div
        className={`modal-card card-face card-choice${deck === "fate" ? " fate" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="card-title"
        ref={dialog}
      >
        <p className="sr-only" role="status" aria-live="polite">
          {selected
            ? `你選了 ${selected.optionId}．${selected.label}：${selected.outcome}。重點：${card.reveal.lesson}`
            : ""}
        </p>

        <p className="card-deck">{deck === "chance" ? "機會卡" : "命運卡"}</p>
        <h2 id="card-title">{card.title}</h2>
        <p className="card-meme">「{card.meme}」</p>

        <div className="card-art">
          {showArt ? (
            <>
              {/* 卡牌圖是執行期由 card-assets.json 查找的教材素材，尺寸與來源不固定，用原生 img 保留原始比例。 */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={art.path}
                alt={art.alt}
                width="640"
                height="360"
                loading="lazy"
                onError={() => setArtFailed(true)}
              />
              <p className="card-credit">圖：{art.credit}（{KIND_LABELS[art.kind] ?? "原創示意"}）</p>
            </>
          ) : (
            <div className="card-art-fallback" role="img" aria-label={`${card.title} 的原創示意圖`}>
              <span aria-hidden="true">{deck === "chance" ? "🎲" : "🔮"}</span>
              <strong>{card.title}</strong>
              <small>{art ? `圖：${art.credit}` : "圖：本專案原創示意圖"}</small>
            </div>
          )}
        </div>

        <p className="card-scenario">{card.scenario}</p>
        <p className="card-facts">
          {card.factLevels.map((level) => (
            <span key={level} className={`fact-badge fact-${level}`}>{FACT_LABELS[level] ?? level}</span>
          ))}
        </p>

        {!selected ? (
          <>
            <p className="card-hint">選一個做法；結果會在選擇後隨機揭曉。</p>
            <div className="card-options" role="group" aria-label="選擇一個做法">
              {card.options.map((option) => (
                <button
                  key={option.id}
                  className="card-option"
                  type="button"
                  onClick={() => setSelected(rollOutcome(option.id))}
                >
                  <span className="card-option-label">{option.id}．{option.label}</span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="card-reveal" ref={revealRef} tabIndex={-1}>
            <p className="card-choice-made">你選了 {selected.optionId}．{selected.label} <span className="card-option-effect">{effectChips(selected.effect)}</span></p>
            <p className="card-outcome">{selected.outcome}</p>
            <div className="card-knowledge">
              <h3>事實怎麼說</h3>
              <p>{card.reveal.facts}</p>
              <p>{card.reveal.context}</p>
              <p className="card-lesson"><strong>AI 素養：</strong>{card.reveal.lesson}</p>
              <p className="card-discussion">討論：{card.reveal.discussion}</p>
              <ul className="card-sources" aria-label="資料來源">
                {card.reveal.sources.map((source) => (
                  <li key={`${source.name}-${source.url}`}>
                    <a href={source.url} target="_blank" rel="noreferrer">{source.name}</a>
                    <span>（{source.date}）</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="modal-actions">
              <button className="btn primary" type="button" onClick={() => onChoose(selected.optionId)}>繼續</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
