/**
 * src/templates/PredictionsHUD.tsx
 * ================================
 * Pure-Remotion cosmic broadcast forecast deck driven by `src/data/predictions.json`.
 * Drop plain text/markdown into `input/predictions/*.txt` or paste a list in chat,
 * rewrite `src/data/predictions.json`, and render directly with zero Python extraction.
 *
 * Scenes (1280 × 720, dark obsidian/cosmic palette):
 *   1. Intro (`introFrames`, default 90 / 3.0s):
 *        Animated split-flap flipboard revealing `yearBadge`, bold headline, and amber subtitle.
 *   2. Slide scenes (`slideFrames` each, default 105 / 3.5s):
 *        - Top-left amber pill (`topBadge`) + top-right shared `<Watermark />`
 *        - Center hero stage supporting `orbit-icons` | `bars` | `counter` | `versus` | `ticket` | `image`
 *          with optional mid-slide `twist` flip/reveal
 *        - Fixed broadcast lower-third bar: orange index block (`01 OF 05` + category),
 *          off-white center (`headline` + 1-line `subtext`), right amber-bordered odds counter (`0% → odds%`)
 *   3. Outro (`outroFrames`, default 150 / 5.0s):
 *        Clean 2-column checklist scorecard with checkboxes, odds %, and `___ / N` header.
 *
 * Where to customize:
 *   - Edit copy, odds, hero variants, twist labels, and timing in `src/data/predictions.json`.
 *   - Place optional PNG artwork inside `public/assets/` and reference via `heroImage: "assets/name.png"`.
 */

import React from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Watermark } from "../components/Watermark";

export type PredictionHeroVariant =
  | "orbit-icons"
  | "bars"
  | "counter"
  | "versus"
  | "ticket"
  | "image";

export interface PredictionItem {
  number: number;
  category: string;
  headline: string;
  subtext: string;
  odds: number;
  oddsLabel?: string;
  heroVariant: PredictionHeroVariant;
  /** Optional relative path inside `public/`, e.g. "assets/trophy.png" */
  heroImage?: string;
  /** Optional mid-slide flip/reveal text such as "0999 → 1000" or "NO GOAL" */
  twist?: string;
}

export interface PredictionsData {
  title: string;
  subtitle: string;
  yearBadge: string;
  topBadge: string;
  scorecardTitle: string;
  handle?: string;
  bgAudio?: string;
  introFrames?: number;
  slideFrames?: number;
  outroFrames?: number;
  items: PredictionItem[];
}

type PredictionsHUDProps = {
  data: PredictionsData;
};

const AMBER = "#F59E0B";
const ORANGE = "#EA580C";
const CREAM = "#F8F5EE";
const OBSIDIAN = "#07080D";

/* Deterministic star/particle positions so every frame renders identically */
const PARTICLES = Array.from({ length: 28 }).map((_, i) => ({
  x: ((i * 197 + 43) % 100),
  y: ((i * 131 + 19) % 100),
  size: 1.5 + (i % 3) * 1.1,
  speed: 0.08 + (i % 5) * 0.035,
  opacity: 0.16 + (i % 4) * 0.11,
}));

/** Subtle cosmic obsidian backdrop with rotating orbit rings, particles, and soft glow */
const CosmicBackdrop: React.FC<{ frame: number }> = ({ frame }) => {
  const slowRot = frame * 0.12;
  const reverseRot = -frame * 0.08;

  return (
    <AbsoluteFill style={{ backgroundColor: OBSIDIAN, overflow: "hidden", pointerEvents: "none" }}>
      {/* Soft radial cosmic glows */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(circle at 50% 42%, rgba(245, 158, 11, 0.14) 0%, rgba(15, 23, 42, 0.28) 38%, rgba(7, 8, 13, 1) 76%)",
        }}
      />

      {/* Faint rotating orbit rings */}
      <svg
        width={1280}
        height={720}
        style={{ position: "absolute", inset: 0, opacity: 0.26 }}
      >
        <g transform={`translate(640, 315) rotate(${slowRot})`}>
          <ellipse cx={0} cy={0} rx={360} ry={130} fill="none" stroke={AMBER} strokeWidth={1} strokeDasharray="6 10" />
        </g>
        <g transform={`translate(640, 315) rotate(${reverseRot + 18})`}>
          <ellipse cx={0} cy={0} rx={490} ry={185} fill="none" stroke="#94A3B8" strokeWidth={0.9} strokeDasharray="4 14" />
        </g>
        <circle cx={640} cy={315} r={240} fill="none" stroke="rgba(248, 250, 252, 0.07)" strokeWidth={1} />
      </svg>

      {/* Tiny drifting ambient particles */}
      {PARTICLES.map((p, idx) => {
        const yOffset = ((p.y - frame * p.speed) % 100 + 100) % 100;
        return (
          <div
            key={idx}
            style={{
              position: "absolute",
              left: `${p.x}%`,
              top: `${yOffset}%`,
              width: p.size,
              height: p.size,
              borderRadius: "50%",
              backgroundColor: idx % 3 === 0 ? AMBER : "#E2E8F0",
              opacity: p.opacity,
            }}
          />
        );
      })}

      {/* Subtle vignette / film grain feel */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage:
            "radial-gradient(rgba(255,255,255,0.03) 1px, transparent 0)",
          backgroundSize: "4px 4px",
          opacity: 0.55,
        }}
      />
    </AbsoluteFill>
  );
};

/** Single split-flap character tile used in the intro flipboard */
const SplitFlapTile: React.FC<{ targetChar: string; frame: number; delay: number }> = ({
  targetChar,
  frame,
  delay,
}) => {
  const local = Math.max(0, frame - delay);
  const flipEnd = 28;
  const locked = local >= flipEnd;
  const alphabet = "0123456789";
  const displayChar = locked
    ? targetChar
    : alphabet[(Math.floor(local * 0.9) + targetChar.charCodeAt(0)) % alphabet.length];

  const flapScaleY = locked ? 1 : 0.72 + Math.abs(Math.sin(local * 0.7)) * 0.28;

  return (
    <div
      style={{
        position: "relative",
        width: 108,
        height: 142,
        borderRadius: 16,
        background: "linear-gradient(180deg, #1E2433 0%, #141824 49%, #0C0F17 51%, #181D2B 100%)",
        border: `1.5px solid ${locked ? `${AMBER}88` : "rgba(255,255,255,0.16)"}`,
        boxShadow: locked
          ? `0 20px 50px rgba(0,0,0,0.55), 0 0 32px ${AMBER}24`
          : "0 16px 40px rgba(0,0,0,0.5)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        transform: `scaleY(${flapScaleY.toFixed(3)})`,
      }}
    >
      <span
        style={{
          color: locked ? CREAM : AMBER,
          fontSize: 94,
          fontWeight: 800,
          lineHeight: 1,
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        }}
      >
        {displayChar}
      </span>
      {/* Center horizontal split-flap seam */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: "50%",
          height: 3,
          marginTop: -1.5,
          backgroundColor: "rgba(0,0,0,0.72)",
        }}
      />
    </div>
  );
};

/** Center animated hero visual for each prediction slide */
const HeroStage: React.FC<{
  item: PredictionItem;
  localFrame: number;
  fps: number;
  slideFrames: number;
}> = ({ item, localFrame, fps, slideFrames }) => {
  const pop = spring({
    frame: localFrame,
    fps,
    config: { damping: 14, stiffness: 140, mass: 0.85 },
  });
  const twistProgress = interpolate(localFrame, [slideFrames * 0.44, slideFrames * 0.58], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const twistVisible = Boolean(item.twist) && twistProgress > 0.05;

  const badgeOverlay = twistVisible ? (
    <div
      style={{
        position: "absolute",
        bottom: -46,
        left: "50%",
        transform: `translateX(-50%) scale(${(0.85 + twistProgress * 0.15).toFixed(3)})`,
        opacity: twistProgress,
        padding: "7px 18px",
        borderRadius: 999,
        backgroundColor: ORANGE,
        color: "#FFFFFF",
        fontSize: 15,
        fontWeight: 800,
        letterSpacing: "0.1em",
        boxShadow: `0 10px 26px ${ORANGE}66`,
        whiteSpace: "nowrap",
        fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
      }}
    >
      {item.twist}
    </div>
  ) : null;

  if (item.heroVariant === "image" && item.heroImage) {
    return (
      <div
        style={{
          position: "relative",
          transform: `scale(${(0.82 + pop * 0.18).toFixed(3)})`,
          opacity: pop,
        }}
      >
        <Img
          src={staticFile(item.heroImage)}
          style={{
            maxWidth: 420,
            maxHeight: 310,
            objectFit: "contain",
            filter: `drop-shadow(0 18px 40px ${AMBER}38)`,
          }}
        />
        {badgeOverlay}
      </div>
    );
  }

  if (item.heroVariant === "orbit-icons") {
    const orbitLabels = ["UI", "AI", "FX", "DB", "VO", "3D"];
    return (
      <div style={{ position: "relative", width: 420, height: 300, transform: `scale(${(0.86 + pop * 0.14).toFixed(3)})` }}>
        <svg width={420} height={300} style={{ position: "absolute", inset: 0 }}>
          <circle cx={210} cy={150} r={108} fill="none" stroke={`${AMBER}55`} strokeWidth={1.5} strokeDasharray="5 7" />
          <circle cx={210} cy={150} r={54} fill={`${AMBER}18`} stroke={AMBER} strokeWidth={2} />
        </svg>
        <div
          style={{
            position: "absolute",
            left: 164,
            top: 104,
            width: 92,
            height: 92,
            borderRadius: "50%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: CREAM,
            fontSize: 22,
            fontWeight: 800,
            letterSpacing: "0.06em",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          }}
        >
          1→6
        </div>
        {orbitLabels.map((lbl, idx) => {
          const angle = (idx / orbitLabels.length) * Math.PI * 2 + localFrame * 0.025;
          const x = 210 + Math.cos(angle) * 108 - 24;
          const y = 150 + Math.sin(angle) * 108 - 24;
          return (
            <div
              key={lbl}
              style={{
                position: "absolute",
                left: x,
                top: y,
                width: 48,
                height: 48,
                borderRadius: 12,
                backgroundColor: "#141824",
                border: `1.5px solid ${idx % 2 === 0 ? AMBER : "rgba(248,250,252,0.28)"}`,
                color: CREAM,
                fontSize: 13,
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0 8px 20px rgba(0,0,0,0.45)",
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
              }}
            >
              {lbl}
            </div>
          );
        })}
        {badgeOverlay}
      </div>
    );
  }

  if (item.heroVariant === "bars") {
    const heights = [0.42, 0.64, 0.56, 0.88, 0.72, 0.96];
    const labels = ["22", "23", "24", "25", "26", "27"];
    return (
      <div
        style={{
          position: "relative",
          width: 480,
          height: 270,
          padding: "26px 32px",
          borderRadius: 20,
          backgroundColor: "rgba(20, 24, 36, 0.82)",
          border: "1px solid rgba(248, 250, 252, 0.14)",
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: 16,
          boxShadow: "0 20px 50px rgba(0,0,0,0.45)",
          transform: `scale(${(0.9 + pop * 0.1).toFixed(3)})`,
        }}
      >
        {heights.map((h, i) => {
          const grow = spring({
            frame: Math.max(0, localFrame - i * 4),
            fps,
            config: { damping: 16, stiffness: 120 },
          });
          const isLast = i === heights.length - 1;
          return (
            <div key={labels[i]} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 8, height: "100%", justifyContent: "flex-end" }}>
              <div
                style={{
                  width: "100%",
                  height: `${Math.max(8, h * grow * 100)}%`,
                  borderRadius: "8px 8px 3px 3px",
                  background: isLast
                    ? `linear-gradient(180deg, ${AMBER} 0%, ${ORANGE} 100%)`
                    : "linear-gradient(180deg, rgba(148,163,184,0.85) 0%, rgba(71,85,105,0.45) 100%)",
                  boxShadow: isLast ? `0 0 24px ${AMBER}55` : "none",
                }}
              />
              <span
                style={{
                  color: isLast ? AMBER : "#94A3B8",
                  fontSize: 13,
                  fontWeight: 700,
                  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                }}
              >
                &apos;{labels[i]}
              </span>
            </div>
          );
        })}
        {badgeOverlay}
      </div>
    );
  }

  if (item.heroVariant === "counter") {
    const flipped = localFrame > slideFrames * 0.44;
    const shownNum = flipped ? "1000" : "0999";
    return (
      <div
        style={{
          position: "relative",
          display: "flex",
          gap: 14,
          transform: `scale(${(0.88 + pop * 0.12).toFixed(3)})`,
        }}
      >
        {shownNum.split("").map((ch, idx) => (
          <SplitFlapTile key={`${idx}-${flipped ? "a" : "b"}`} targetChar={ch} frame={flipped ? localFrame - Math.floor(slideFrames * 0.44) + 20 : 40} delay={idx * 2} />
        ))}
        {badgeOverlay}
      </div>
    );
  }

  if (item.heroVariant === "versus") {
    return (
      <div
        style={{
          position: "relative",
          display: "flex",
          alignItems: "center",
          gap: 28,
          transform: `scale(${(0.88 + pop * 0.12).toFixed(3)})`,
        }}
      >
        <div
          style={{
            width: 210,
            height: 170,
            borderRadius: 20,
            backgroundColor: "rgba(20, 24, 36, 0.88)",
            border: `2px solid ${AMBER}`,
            boxShadow: `0 18px 40px ${AMBER}24`,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
          }}
        >
          <span style={{ color: AMBER, fontSize: 13, fontWeight: 700, letterSpacing: "0.1em", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>
            LOCAL CPU
          </span>
          <span style={{ color: CREAM, fontSize: 42, fontWeight: 800 }}>FREE</span>
        </div>

        <div
          style={{
            width: 58,
            height: 58,
            borderRadius: "50%",
            backgroundColor: ORANGE,
            color: "#FFFFFF",
            fontSize: 20,
            fontWeight: 900,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: `0 0 28px ${ORANGE}66`,
          }}
        >
          VS
        </div>

        <div
          style={{
            width: 210,
            height: 170,
            borderRadius: 20,
            backgroundColor: "rgba(20, 24, 36, 0.65)",
            border: "1.5px solid rgba(148, 163, 184, 0.35)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
          }}
        >
          <span style={{ color: "#94A3B8", fontSize: 13, fontWeight: 700, letterSpacing: "0.1em", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>
            CLOUD API
          </span>
          <span style={{ color: "#CBD5E1", fontSize: 38, fontWeight: 800 }}>$$$/mo</span>
        </div>
        {badgeOverlay}
      </div>
    );
  }

  // Default: `ticket` hero variant
  return (
    <div
      style={{
        position: "relative",
        width: 470,
        padding: "32px 38px",
        borderRadius: 18,
        background: `linear-gradient(135deg, ${CREAM} 0%, #E7E1D3 100%)`,
        color: "#111827",
        border: `2px dashed ${ORANGE}`,
        boxShadow: "0 24px 60px rgba(0,0,0,0.5)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 10,
        transform: `rotate(${(-2 + pop * 1).toFixed(2)}deg) scale(${(0.86 + pop * 0.14).toFixed(3)})`,
      }}
    >
      <span
        style={{
          color: ORANGE,
          fontSize: 13,
          fontWeight: 800,
          letterSpacing: "0.16em",
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        }}
      >
        ADMIT ONE · WILDCARD
      </span>
      <span style={{ fontSize: 44, fontWeight: 900, letterSpacing: "-0.02em" }}>
        {item.odds}% ODDS
      </span>
      <span style={{ fontSize: 14, color: "#475569", fontWeight: 600 }}>
        {item.category} · #{String(item.number).padStart(2, "0")}
      </span>
      {badgeOverlay}
    </div>
  );
};

export const PredictionsHUD: React.FC<PredictionsHUDProps> = ({ data }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const items = data.items ?? [];
  const introFrames = data.introFrames ?? 90;
  const slideFrames = data.slideFrames ?? 105;
  const slidesTotal = items.length * slideFrames;
  const slidesEnd = introFrames + slidesTotal;

  const isIntro = frame < introFrames;
  const isOutro = frame >= slidesEnd;
  const handleText = data.handle || "X @mujebolnedo";

  return (
    <AbsoluteFill style={{ fontFamily: "ui-sans-serif, system-ui, -apple-system, sans-serif" }}>
      <CosmicBackdrop frame={frame} />
      {data.bgAudio ? <Audio src={staticFile(data.bgAudio)} /> : null}

      {/* 1. INTRO: Split-flap flipboard */}
      {isIntro ? (
        <AbsoluteFill
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 28,
            padding: 60,
          }}
        >
          <div style={{ display: "flex", gap: 16 }}>
            {(data.yearBadge || "2027").split("").map((ch, idx) => (
              <SplitFlapTile key={idx} targetChar={ch} frame={frame} delay={idx * 6} />
            ))}
          </div>

          <h1
            style={{
              margin: 0,
              color: CREAM,
              fontSize: 54,
              fontWeight: 900,
              letterSpacing: "-0.025em",
              textAlign: "center",
              opacity: interpolate(frame, [26, 46], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
            }}
          >
            {data.title}
          </h1>

          <p
            style={{
              margin: 0,
              color: AMBER,
              fontSize: 24,
              fontWeight: 600,
              letterSpacing: "0.02em",
              textAlign: "center",
              opacity: interpolate(frame, [38, 56], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
            }}
          >
            {data.subtitle}
          </p>

          <Watermark label={handleText} variant="dark" style={{ position: "absolute", bottom: 26, right: 36 }} />
        </AbsoluteFill>
      ) : null}

      {/* 2. SLIDES: Hero stage + fixed broadcast lower-third */}
      {!isIntro && !isOutro && items.length > 0 ? (() => {
        const slideOffset = frame - introFrames;
        const slideIdx = Math.min(items.length - 1, Math.floor(slideOffset / slideFrames));
        const localFrame = slideOffset - slideIdx * slideFrames;
        const item = items[slideIdx];
        const countedOdds = Math.round(
          interpolate(localFrame, [6, 36], [0, item.odds], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          })
        );
        const enterY = interpolate(localFrame, [0, 12], [28, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        const enterOp = interpolate(localFrame, [0, 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

        return (
          <AbsoluteFill>
            {/* Top bar: amber badge + watermark */}
            <div
              style={{
                position: "absolute",
                top: 28,
                left: 38,
                right: 38,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <div
                style={{
                  padding: "7px 16px",
                  borderRadius: 999,
                  backgroundColor: `${AMBER}22`,
                  border: `1.5px solid ${AMBER}`,
                  color: AMBER,
                  fontSize: 13,
                  fontWeight: 800,
                  letterSpacing: "0.1em",
                  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                }}
              >
                {data.topBadge}
              </div>

              <Watermark label={handleText} variant="dark" style={{ fontSize: 14 }} />
            </div>

            {/* Center hero stage */}
            <div
              style={{
                position: "absolute",
                top: 76,
                bottom: 162,
                left: 60,
                right: 60,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <HeroStage item={item} localFrame={localFrame} fps={fps} slideFrames={slideFrames} />
            </div>

            {/* Fixed broadcast lower-third bar */}
            <div
              style={{
                position: "absolute",
                left: 38,
                right: 38,
                bottom: 30,
                height: 112,
                borderRadius: 14,
                overflow: "hidden",
                display: "flex",
                alignItems: "stretch",
                boxShadow: "0 20px 46px rgba(0,0,0,0.55)",
                transform: `translateY(${enterY.toFixed(1)}px)`,
                opacity: enterOp,
              }}
            >
              {/* Left orange index block */}
              <div
                style={{
                  width: 176,
                  backgroundColor: ORANGE,
                  padding: "14px 18px",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "center",
                  gap: 6,
                }}
              >
                <span
                  style={{
                    color: "#FFFFFF",
                    fontSize: 22,
                    fontWeight: 900,
                    letterSpacing: "0.02em",
                    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                  }}
                >
                  {String(item.number).padStart(2, "0")} OF {String(items.length).padStart(2, "0")}
                </span>
                <span
                  style={{
                    color: "rgba(255,255,255,0.88)",
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: "0.1em",
                    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                  }}
                >
                  {item.category}
                </span>
              </div>

              {/* Off-white center headline & subtext */}
              <div
                style={{
                  flex: 1,
                  backgroundColor: CREAM,
                  padding: "14px 26px",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "center",
                  gap: 6,
                }}
              >
                <span style={{ color: "#0F172A", fontSize: 24, fontWeight: 800, letterSpacing: "-0.02em", lineHeight: 1.15 }}>
                  {item.headline}
                </span>
                <span style={{ color: "#475569", fontSize: 15, fontWeight: 500 }}>
                  {item.subtext}
                </span>
              </div>

              {/* Right amber-bordered counting odds badge */}
              <div
                style={{
                  width: 162,
                  backgroundColor: "#111622",
                  borderLeft: `3px solid ${AMBER}`,
                  padding: "12px 16px",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 4,
                }}
              >
                <span
                  style={{
                    color: AMBER,
                    fontSize: 40,
                    fontWeight: 900,
                    lineHeight: 1,
                    fontVariantNumeric: "tabular-nums",
                    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                  }}
                >
                  {countedOdds}%
                </span>
                <span
                  style={{
                    color: "#CBD5E1",
                    fontSize: 10,
                    fontWeight: 700,
                    letterSpacing: "0.1em",
                    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                  }}
                >
                  {item.oddsLabel || "2027 ODDS"}
                </span>
              </div>
            </div>
          </AbsoluteFill>
        );
      })() : null}

      {/* 3. OUTRO: 2-column checklist scorecard */}
      {isOutro ? (
        <AbsoluteFill
          style={{
            padding: "46px 56px",
            display: "flex",
            flexDirection: "column",
            gap: 28,
          }}
        >
          {/* Header with score blank */}
          <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", borderBottom: `2px solid ${AMBER}55`, paddingBottom: 18 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span style={{ color: AMBER, fontSize: 13, fontWeight: 800, letterSpacing: "0.14em", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>
                {data.topBadge}
              </span>
              <h2 style={{ margin: 0, color: CREAM, fontSize: 42, fontWeight: 900, letterSpacing: "-0.02em" }}>
                {data.scorecardTitle}
              </h2>
            </div>

            <div
              style={{
                padding: "10px 22px",
                borderRadius: 12,
                backgroundColor: "rgba(20, 24, 36, 0.9)",
                border: `2px solid ${AMBER}`,
                color: CREAM,
                fontSize: 30,
                fontWeight: 800,
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
              }}
            >
              ___ / {items.length}
            </div>
          </div>

          {/* 2-column checklist */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              gap: 16,
            }}
          >
            {items.map((item, idx) => {
              const rowOp = interpolate(frame - slidesEnd, [idx * 4, idx * 4 + 12], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              });
              return (
                <div
                  key={item.number}
                  style={{
                    padding: "16px 20px",
                    borderRadius: 14,
                    backgroundColor: "rgba(20, 24, 36, 0.85)",
                    border: "1px solid rgba(248, 250, 252, 0.14)",
                    display: "flex",
                    alignItems: "center",
                    gap: 14,
                    opacity: rowOp,
                  }}
                >
                  <div
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 6,
                      border: `2px solid ${AMBER}`,
                      flexShrink: 0,
                    }}
                  />
                  <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 3, overflow: "hidden" }}>
                    <span style={{ color: "#94A3B8", fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>
                      {String(item.number).padStart(2, "0")} · {item.category}
                    </span>
                    <span
                      style={{
                        color: CREAM,
                        fontSize: 15,
                        fontWeight: 700,
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {item.headline}
                    </span>
                  </div>
                  <span
                    style={{
                      color: AMBER,
                      fontSize: 20,
                      fontWeight: 800,
                      fontVariantNumeric: "tabular-nums",
                      fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                    }}
                  >
                    {item.odds}%
                  </span>
                </div>
              );
            })}
          </div>

          <Watermark label={handleText} variant="dark" style={{ position: "absolute", bottom: 26, right: 56 }} />
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};

