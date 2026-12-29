/**
 * src/templates/CardGridShowcase.tsx
 * ==================================
 * Swiss Modernism 2.0 editorial card-grid showcase driven by `src/data/card_grid.json`.
 *
 * Design north star:
 *   Warm archival paper (`#F5F2EC`), deep ink (`#141413`), razor-thin hairline
 *   rules (`#DFDAD0`), and ONE disciplined vermilion accent (`#D9381E`).
 *   Zero rainbow SaaS palettes, zero cheesy icon boxes, zero fake `$` terminals.
 *
 * Hierarchy (1280 × 720, crisp on both PC and mobile feeds):
 *   - Editorial serif header with bold title, calm subtitle, and single `X @mujebolnedo` handle.
 *   - 3 clean horizontal chapter bands (`01 · OUTBOUND`, `02 · INBOUND`, `03 · SCALE`).
 *   - 12 crisp numbered cards (`01`..`12`): quiet at rest, while the active card
 *     snaps cleanly forward with pure `#FFFFFF` surface, `2px` ink frame, and
 *     vermilion proof metric.
 *   - Bottom deep-ink (`#141413`) editorial rule strip with a live progress hairline,
 *     the active card's concrete takeaway/case study, and crisp `01 / 12` index.
 *
 * Where to customize:
 *   - Edit titles, chapters, proof numbers, quotes, and timing in `src/data/card_grid.json`.
 *   - Change `ACCENT` below to re-theme the single accent color across the entire video.
 */

import React from "react";
import { AbsoluteFill, Audio, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Watermark } from "../components/Watermark";

export interface CardGridRow {
  label: string;
  accentColor?: string;
  installCommand: string;
}

export interface CardGridItem {
  id: string;
  row: number;
  name: string;
  tagline: string;
  promptExample: string;
  icon?: string;
  stars?: string;
  repo?: string;
  /** Bottom editorial takeaway / case-study note for this specific card */
  installCommand?: string;
}

export interface CardGridData {
  title: string;
  subtitle: string;
  handle: string;
  framesPerCard?: number;
  bgAudio?: string;
  rows: CardGridRow[];
  cards: CardGridItem[];
}

type CardGridShowcaseProps = {
  data: CardGridData;
};

/* Swiss Editorial tokens — one disciplined accent color, zero rainbow slop */
const PAPER = "#F5F2EC";
const PAPER_MUTED = "#FAF8F4";
const INK = "#141413";
const STONE = "#57534E";
const HAIRLINE = "#DFDAD0";
const ACCENT = "#D9381E"; // Editorial vermilion

export const CardGridShowcase: React.FC<CardGridShowcaseProps> = ({ data }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const framesPerCard = Math.max(12, data.framesPerCard ?? 60);
  const cards = data.cards ?? [];
  const rows = data.rows ?? [];
  const totalCards = Math.max(1, cards.length);
  const activeIndex = Math.min(totalCards - 1, Math.floor(frame / framesPerCard));
  const activeCard = cards[activeIndex] ?? cards[0];
  const activeRow = rows[activeCard?.row ?? 0] ?? rows[0];
  const counterLabel = `${String(activeIndex + 1).padStart(2, "0")} / ${String(totalCards).padStart(2, "0")}`;
  const progressPct = Math.min(100, ((activeIndex + 1) / totalCards) * 100);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: PAPER,
        padding: "28px 36px 24px 36px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        gap: 16,
        fontFamily: "ui-sans-serif, system-ui, -apple-system, sans-serif",
      }}
    >
      {data.bgAudio ? <Audio src={staticFile(data.bgAudio)} /> : null}

      {/* 1. Editorial header separated by a crisp 2px ink rule */}
      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: 20,
          paddingBottom: 14,
          borderBottom: `2px solid ${INK}`,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <h1
            style={{
              margin: 0,
              color: INK,
              fontSize: 34,
              fontWeight: 700,
              letterSpacing: "-0.025em",
              lineHeight: 1.08,
              fontFamily: 'Georgia, "Times New Roman", serif',
            }}
          >
            {data.title}
          </h1>
          <p style={{ margin: 0, color: STONE, fontSize: 15, fontWeight: 500, letterSpacing: "0.005em" }}>
            {data.subtitle}
          </p>
        </div>

        <Watermark
          label={data.handle ? `X ${data.handle}` : "X @mujebolnedo"}
          variant="light"
          style={{ fontSize: 15, fontWeight: 800, color: INK, paddingBottom: 2, letterSpacing: "0.04em" }}
        />
      </div>

      {/* 2. 3 clean Swiss chapter rows × 4 sharp numbered cards */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 14 }}>
        {rows.map((row, rowIdx) => {
          const rowCards = cards.filter((c) => c.row === rowIdx);
          const rowActive = activeCard?.row === rowIdx;

          return (
            <div key={row.label} style={{ display: "flex", flexDirection: "column", gap: 6, flex: 1 }}>
              {/* Minimal horizontal chapter eyebrow */}
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span
                  style={{
                    color: rowActive ? ACCENT : STONE,
                    fontSize: 11,
                    fontWeight: 800,
                    letterSpacing: "0.14em",
                    textTransform: "uppercase",
                    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                  }}
                >
                  {String(rowIdx + 1).padStart(2, "0")} · {row.label}
                </span>
                <div style={{ flex: 1, height: 1, backgroundColor: rowActive ? `${ACCENT}66` : HAIRLINE }} />
              </div>

              {/* 4 cards across this chapter */}
              <div
                style={{
                  flex: 1,
                  display: "grid",
                  gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                  gap: 12,
                }}
              >
                {rowCards.map((card) => {
                  const globalIdx = cards.findIndex((c) => c.id === card.id);
                  const isActive = globalIdx === activeIndex;
                  const localFrame = Math.max(0, frame - globalIdx * framesPerCard);
                  const pop = isActive
                    ? spring({
                        frame: localFrame,
                        fps,
                        config: { damping: 16, stiffness: 200, mass: 0.75 },
                      })
                    : 0;

                  const scale = 1 + pop * 0.035;
                  const opacity = isActive ? 1 : 0.62;

                  return (
                    <div
                      key={card.id}
                      style={{
                        position: "relative",
                        backgroundColor: isActive ? "#FFFFFF" : PAPER_MUTED,
                        borderRadius: 6,
                        border: isActive ? `2px solid ${INK}` : `1px solid ${HAIRLINE}`,
                        boxShadow: isActive ? "0 14px 30px rgba(20, 20, 19, 0.14)" : "none",
                        transform: `scale(${scale.toFixed(4)})`,
                        opacity,
                        zIndex: isActive ? 10 : 1,
                        padding: "11px 14px 10px 14px",
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                        overflow: "hidden",
                      }}
                    >
                      {/* Crisp vermilion top indicator only on the active card */}
                      {isActive ? (
                        <div
                          style={{
                            position: "absolute",
                            top: 0,
                            left: 0,
                            right: 0,
                            height: 4,
                            backgroundColor: ACCENT,
                          }}
                        />
                      ) : null}

                      {/* Top row: sharp monospace index + concise proof number */}
                      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
                        <span
                          style={{
                            color: isActive ? ACCENT : STONE,
                            fontSize: 12,
                            fontWeight: 800,
                            letterSpacing: "0.06em",
                            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                          }}
                        >
                          {String(globalIdx + 1).padStart(2, "0")}
                        </span>

                        {card.stars ? (
                          <span
                            style={{
                              color: isActive ? INK : STONE,
                              fontSize: 11.5,
                              fontWeight: 800,
                              letterSpacing: "0.02em",
                              whiteSpace: "nowrap",
                              flexShrink: 0,
                              fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                            }}
                          >
                            {card.stars}
                          </span>
                        ) : null}
                      </div>

                      {/* Middle: bold editorial card title + crisp takeaway */}
                      <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                        <span
                          style={{
                            color: INK,
                            fontSize: 18,
                            fontWeight: 800,
                            letterSpacing: "-0.02em",
                            lineHeight: 1.15,
                          }}
                        >
                          {card.name}
                        </span>
                        <p
                          style={{
                            margin: 0,
                            color: isActive ? "#292524" : STONE,
                            fontSize: 12.5,
                            lineHeight: 1.32,
                            fontWeight: 500,
                          }}
                        >
                          {card.tagline}
                        </p>
                      </div>

                      {/* Bottom micro-rule */}
                      <span
                        style={{
                          paddingTop: 6,
                          borderTop: `1px solid ${isActive ? "#E7E5E4" : "transparent"}`,
                          color: isActive ? ACCENT : "#78716C",
                          fontSize: 11,
                          fontWeight: 700,
                          letterSpacing: "0.01em",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        → {card.promptExample}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* 3. Deep-ink editorial takeaway bar with crisp vermilion progress hairline */}
      <div
        style={{
          position: "relative",
          height: 54,
          borderRadius: 6,
          backgroundColor: INK,
          padding: "0 20px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 18,
          overflow: "hidden",
        }}
      >
        {/* Live horizontal progress indicator across top edge */}
        <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 3, backgroundColor: "rgba(255,255,255,0.12)" }}>
          <div style={{ width: `${progressPct}%`, height: "100%", backgroundColor: ACCENT }} />
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 12, overflow: "hidden" }}>
          <span
            style={{
              padding: "3px 8px",
              borderRadius: 4,
              backgroundColor: ACCENT,
              color: "#FFFFFF",
              fontSize: 11,
              fontWeight: 800,
              letterSpacing: "0.08em",
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
              flexShrink: 0,
            }}
          >
            {activeCard?.repo ? activeCard.repo.toUpperCase() : "PROOF"}
          </span>
          <span
            style={{
              color: PAPER,
              fontSize: 14,
              fontWeight: 600,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {activeCard?.installCommand || activeRow?.installCommand || ""}
          </span>
        </div>

        <span
          style={{
            color: PAPER,
            fontSize: 14,
            fontWeight: 800,
            letterSpacing: "0.06em",
            fontVariantNumeric: "tabular-nums",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
            flexShrink: 0,
          }}
        >
          {counterLabel}
        </span>
      </div>
    </AbsoluteFill>
  );
};
