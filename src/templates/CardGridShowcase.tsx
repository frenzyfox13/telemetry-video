/**
 * src/templates/CardGridShowcase.tsx
 * ==================================
 * Pure-Remotion editorial card-grid showcase driven completely by `src/data/card_grid.json`.
 * No Python extraction needed — swap JSON items anytime to generate a brand-new video!
 *
 * Layout (1280 × 720, crisp light mode for X & mobile legibility):
 *   - Outer canvas: `#F8FAFC` with subtle slate card borders (`#E2E8F0`).
 *   - Top header: bold title, friendly subtitle, and `@mujebolnedo` handle pill.
 *   - 3 rows × 4 cards with rotated vertical category pills on the left.
 *   - Each card stays softly dimmed at rest; on its turn (`framesPerCard`),
 *     it springs forward (`scale: 1.075`, colored top bar, soft lifted shadow).
 *   - Bottom dark terminal bar (`#0F172A`) showing the active row's `installCommand`,
 *     active repo link, and live counter (`01 / 12`).
 *   - Includes shared `<Watermark />` (`X @mujebolnedo`).
 *
 * Where to customize:
 *   - Edit titles, categories, repos, stars, colors, and `framesPerCard` directly in `src/data/card_grid.json`.
 */

import React from "react";
import { AbsoluteFill, Audio, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Watermark } from "../components/Watermark";

export interface CardGridRow {
  label: string;
  accentColor: string;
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

/** Compact inline SVG badges so every card looks crisp with zero external icon dependencies */
const CardIcon: React.FC<{ name?: string; color: string }> = ({ name, color }) => {
  const stroke = { stroke: color, strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" };
  return (
    <svg width={18} height={18} viewBox="0 0 24 24">
      {name === "eye" ? (
        <>
          <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z" {...stroke} />
          <circle cx="12" cy="12" r="3" {...stroke} />
        </>
      ) : name === "film" ? (
        <>
          <rect x="3" y="5" width="18" height="14" rx="2" {...stroke} />
          <path d="M10 9.5l5 2.5-5 2.5v-5z" fill={color} />
        </>
      ) : name === "mic" ? (
        <>
          <rect x="9" y="4" width="6" height="10" rx="3" {...stroke} />
          <path d="M5 11a7 7 0 0 0 14 0M12 18v3" {...stroke} />
        </>
      ) : name === "wave" ? (
        <path d="M3 12h3l2-6 4 12 3-9 2 3h4" {...stroke} />
      ) : name === "target" ? (
        <>
          <circle cx="12" cy="12" r="8" {...stroke} />
          <circle cx="12" cy="12" r="3" {...stroke} />
        </>
      ) : name === "globe" ? (
        <>
          <circle cx="12" cy="12" r="9" {...stroke} />
          <path d="M3 12h18M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18" {...stroke} />
        </>
      ) : name === "grid" ? (
        <>
          <rect x="4" y="4" width="6" height="6" rx="1" {...stroke} />
          <rect x="14" y="4" width="6" height="6" rx="1" {...stroke} />
          <rect x="4" y="14" width="6" height="6" rx="1" {...stroke} />
          <rect x="14" y="14" width="6" height="6" rx="1" {...stroke} />
        </>
      ) : name === "bolt" ? (
        <path d="M13 2L4 14h7l-1 8 10-12h-7l0-8z" {...stroke} />
      ) : (
        <>
          <path d="M12 3l8 4.5-8 4.5-8-4.5L12 3z" {...stroke} />
          <path d="M4 12l8 4.5 8-4.5M4 16.5L12 21l8-4.5" {...stroke} />
        </>
      )}
    </svg>
  );
};

export const CardGridShowcase: React.FC<CardGridShowcaseProps> = ({ data }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const framesPerCard = Math.max(12, data.framesPerCard ?? 30);
  const cards = data.cards ?? [];
  const rows = data.rows ?? [];
  const totalCards = Math.max(1, cards.length);
  const activeIndex = Math.min(totalCards - 1, Math.floor(frame / framesPerCard));
  const activeCard = cards[activeIndex] ?? cards[0];
  const activeRow = rows[activeCard?.row ?? 0] ?? rows[0];
  const accentColor = activeRow?.accentColor || "#2563EB";
  const counterLabel = `${String(activeIndex + 1).padStart(2, "0")} / ${String(totalCards).padStart(2, "0")}`;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#F8FAFC",
        padding: "24px 28px 20px 28px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        gap: 14,
        fontFamily: "ui-sans-serif, system-ui, -apple-system, sans-serif",
      }}
    >
      {/* Optional background audio track */}
      {data.bgAudio ? <Audio src={staticFile(data.bgAudio)} /> : null}

      {/* 1. Top editorial header */}
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
          <h1
            style={{
              margin: 0,
              color: "#0F172A",
              fontSize: 30,
              fontWeight: 800,
              letterSpacing: "-0.025em",
              lineHeight: 1.15,
            }}
          >
            {data.title}
          </h1>
          <p style={{ margin: 0, color: "#475569", fontSize: 15, fontWeight: 500 }}>
            {data.subtitle}
          </p>
        </div>

        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
          <div
            style={{
              padding: "6px 14px",
              borderRadius: 999,
              backgroundColor: "#FFFFFF",
              border: "1px solid #E2E8F0",
              color: "#0F172A",
              fontSize: 13,
              fontWeight: 700,
              boxShadow: "0 2px 8px rgba(15, 23, 42, 0.04)",
            }}
          >
            {data.handle || "@mujebolnedo"}
          </div>
          <Watermark label="X @mujebolnedo" variant="light" style={{ fontSize: 12 }} />
        </div>
      </div>

      {/* 2. 3×4 editorial card grid with rotated category pills on the left */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 14 }}>
        {rows.map((row, rowIdx) => {
          const rowCards = cards.filter((c) => c.row === rowIdx);
          return (
            <div
              key={row.label}
              style={{
                display: "flex",
                alignItems: "stretch",
                gap: 12,
                height: 154,
              }}
            >
              {/* Left vertical rotated category pill */}
              <div
                style={{
                  width: 34,
                  borderRadius: 10,
                  backgroundColor: `${row.accentColor}14`,
                  border: `1px solid ${row.accentColor}35`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  overflow: "hidden",
                }}
              >
                <span
                  style={{
                    color: row.accentColor,
                    fontSize: 10,
                    fontWeight: 800,
                    letterSpacing: "0.1em",
                    whiteSpace: "nowrap",
                    transform: "rotate(-90deg)",
                    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                  }}
                >
                  {row.label}
                </span>
              </div>

              {/* 4 cards across this row */}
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
                        config: { damping: 14, stiffness: 180, mass: 0.7 },
                      })
                    : 0;

                  const scale = 1 + pop * 0.06;
                  const opacity = isActive ? 1 : 0.68;

                  return (
                    <div
                      key={card.id}
                      style={{
                        position: "relative",
                        backgroundColor: "#FFFFFF",
                        borderRadius: 14,
                        border: isActive ? `2px solid ${row.accentColor}` : "1px solid #E2E8F0",
                        boxShadow: isActive
                          ? `0 16px 34px ${row.accentColor}26, 0 4px 12px rgba(15, 23, 42, 0.08)`
                          : "0 2px 8px rgba(15, 23, 42, 0.03)",
                        transform: `scale(${scale.toFixed(4)})`,
                        opacity,
                        zIndex: isActive ? 10 : 1,
                        overflow: "hidden",
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                        padding: "13px 14px 12px 14px",
                      }}
                    >
                      {/* Active colored top bar */}
                      <div
                        style={{
                          position: "absolute",
                          top: 0,
                          left: 0,
                          right: 0,
                          height: isActive ? 5 : 3,
                          backgroundColor: isActive ? row.accentColor : "#CBD5E1",
                        }}
                      />

                      {/* Card header: icon badge + name + stars */}
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 2 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <div
                            style={{
                              width: 30,
                              height: 30,
                              borderRadius: 8,
                              backgroundColor: `${row.accentColor}12`,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <CardIcon name={card.icon} color={row.accentColor} />
                          </div>
                          <span style={{ color: "#0F172A", fontSize: 16, fontWeight: 700, letterSpacing: "-0.015em" }}>
                            {card.name}
                          </span>
                        </div>

                        {card.stars ? (
                          <span
                            style={{
                              padding: "2px 7px",
                              borderRadius: 999,
                              backgroundColor: "#F1F5F9",
                              color: "#334155",
                              fontSize: 11,
                              fontWeight: 700,
                              fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                            }}
                          >
                            ★ {card.stars}
                          </span>
                        ) : null}
                      </div>

                      {/* Tagline */}
                      <p
                        style={{
                          margin: "8px 0 6px 0",
                          color: "#334155",
                          fontSize: 12.5,
                          lineHeight: 1.35,
                          fontWeight: 500,
                        }}
                      >
                        {card.tagline}
                      </p>

                      {/* Example prompt / quick note */}
                      <div
                        style={{
                          padding: "5px 8px",
                          borderRadius: 7,
                          backgroundColor: isActive ? `${row.accentColor}0D` : "#F8FAFC",
                          border: `1px solid ${isActive ? `${row.accentColor}28` : "#E2E8F0"}`,
                          color: isActive ? row.accentColor : "#64748B",
                          fontSize: 11,
                          fontWeight: 600,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        “{card.promptExample}”
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* 3. Bottom dark terminal bar with active install command + counter */}
      <div
        style={{
          height: 54,
          borderRadius: 14,
          backgroundColor: "#0F172A",
          padding: "0 20px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          boxShadow: "0 8px 24px rgba(15, 23, 42, 0.14)",
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12, overflow: "hidden" }}>
          <span style={{ color: accentColor, fontSize: 15, fontWeight: 700 }}>$</span>
          <span style={{ color: "#F8FAFC", fontSize: 14, fontWeight: 600, whiteSpace: "nowrap" }}>
            {activeRow?.installCommand ?? "npx create-video@latest --skills"}
          </span>
          {activeCard?.repo ? (
            <span style={{ color: "#94A3B8", fontSize: 12.5, whiteSpace: "nowrap" }}>
              · github.com/{activeCard.repo}
            </span>
          ) : null}
        </div>

        <span
          style={{
            padding: "4px 10px",
            borderRadius: 8,
            backgroundColor: "rgba(255, 255, 255, 0.1)",
            color: "#F8FAFC",
            fontSize: 13,
            fontWeight: 700,
            fontVariantNumeric: "tabular-nums",
            whiteSpace: "nowrap",
          }}
        >
          {counterLabel}
        </span>
      </div>
    </AbsoluteFill>
  );
};

