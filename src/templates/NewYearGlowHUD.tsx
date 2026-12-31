/**
 * src/templates/NewYearGlowHUD.tsx
 * ================================
 * Pure-Remotion New Year animation (`1920×1080` landscape, 10s, silent)
 * combining our two reference clips:
 *   - Act 1 (0–4.2s): Side-by-side `2026` (playful flat confetti cloud pulsing
 *     into a simple heart) vs `2027` (glossy 3D golden beads & stars forming
 *     `27`, pulsing into a glowing pink heart with tiny fireworks).
 *   - Act 2 (4.2–10s): The `2026` confetti gracefully sweeps across and merges
 *     into the centered golden `27` finale, pulsing once more around the
 *     heart before settling with twinkling starlight and a quiet wish:
 *     "thank you for 2026 — happy new year."
 *
 * Where to customize:
 *   - Edit the two whisper captions or handle right inside `COPY` below.
 *   - Adjust `GOLD_27_POINTS` to tweak bead spacing on the sculpted `27`.
 */

import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Watermark } from "../components/Watermark";

/* -------------------------------------------------------------------------- */
/* Editable copy (zero news, pure warmth)                                     */
/* -------------------------------------------------------------------------- */
const COPY = {
  leftYear: "2026",
  rightYear: "2027",
  line1: "same heart. brighter year.",
  line2: "thank you for 2026 — happy new year.",
  handle: "X @mujebolnedo",
};

/* -------------------------------------------------------------------------- */
/* Deterministic helpers (smooth & repeatable across every render)            */
/* -------------------------------------------------------------------------- */
const pseudo = (seed: number) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
};

/* Heart SVG path centered at (0, 0) */
const HEART_PATH =
  "M 0 58 C -8 50, -68 10, -68 -24 C -68 -50, -48 -68, -24 -68 C -10 -68, -3 -60, 0 -52 C 3 -60, 10 -68, 24 -68 C 48 -68, 68 -50, 68 -24 C 68 10, 8 50, 0 58 Z";

/* 5-point star SVG path centered at (0, 0), radius ~1 */
const starPath = (rOuter: number, rInner: number) => {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const r = i % 2 === 0 ? rOuter : rInner;
    pts.push(`${(Math.cos(angle) * r).toFixed(2)},${(Math.sin(angle) * r).toFixed(2)}`);
  }
  return `M ${pts.join(" L ")} Z`;
};

/* Sculpted golden bead positions forming "27" centered around (0, 0) */
interface Bead {
  x: number;
  y: number;
  r: number;
  isStar?: boolean;
  angle: number;
}

const GOLD_27_BEADS: Bead[] = [
  // Digit "2" (left half: x ≈ -175 to -25)
  { x: -162, y: -90, r: 19, angle: -2.4 },
  { x: -124, y: -116, r: 17, angle: -2.0 },
  { x: -80, y: -118, r: 19, angle: -1.6 },
  { x: -42, y: -92, r: 18, angle: -1.1 },
  { x: -34, y: -48, r: 19, angle: -0.5 },
  { x: -58, y: -8, r: 22, isStar: true, angle: 0.1 },
  { x: -94, y: 28, r: 18, angle: 0.7 },
  { x: -128, y: 66, r: 21, isStar: true, angle: 1.4 },
  { x: -162, y: 108, r: 19, angle: 2.2 },
  { x: -118, y: 112, r: 18, angle: 2.6 },
  { x: -74, y: 112, r: 19, angle: 2.9 },
  { x: -32, y: 112, r: 17, angle: 0.5 },

  // Digit "7" (right half: x ≈ +38 to +182)
  { x: 42, y: -112, r: 19, angle: -2.2 },
  { x: 88, y: -112, r: 17, angle: -1.7 },
  { x: 132, y: -112, r: 20, angle: -1.2 },
  { x: 176, y: -110, r: 18, angle: -0.6 },
  { x: 158, y: -68, r: 22, isStar: true, angle: -0.2 },
  { x: 134, y: -26, r: 18, angle: 0.3 },
  { x: 110, y: 16, r: 19, angle: 0.8 },
  { x: 88, y: 58, r: 21, isStar: true, angle: 1.3 },
  { x: 66, y: 102, r: 19, angle: 1.9 },
  { x: 54, y: 118, r: 12, angle: 2.4 },
];

/* Left 2026 playful confetti cluster */
const CONFETTI_COLORS = ["#22D3EE", "#FACC15", "#FB7185", "#4ADE80", "#F472B6", "#60A5FA"];
const LEFT_CONFETTI = Array.from({ length: 42 }, (_, i) => {
  const angle = pseudo(i * 3.1) * Math.PI * 2;
  const dist = 24 + Math.sqrt(pseudo(i * 7.7)) * 140;
  return {
    x: Math.cos(angle) * dist,
    y: Math.sin(angle) * dist,
    r: 6 + pseudo(i * 5.3) * 11,
    isStar: i % 4 === 0,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    rot: pseudo(i * 11.9) * 360,
    phase: pseudo(i * 13.7) * Math.PI * 2,
  };
});

/* Tiny firework burst helper */
const FireworkBurst: React.FC<{
  cx: number;
  cy: number;
  progress: number;
  color: string;
  secondary: string;
  scale?: number;
}> = ({ cx, cy, progress, color, secondary, scale = 1 }) => {
  if (progress <= 0 || progress >= 1) return null;
  const rays = 12;
  const spread = (12 + progress * 58) * scale;
  const opacity = progress < 0.25 ? progress / 0.25 : 1 - (progress - 0.25) / 0.75;

  return (
    <g transform={`translate(${cx}, ${cy})`} opacity={opacity}>
      {Array.from({ length: rays }, (_, i) => {
        const a = (i / rays) * Math.PI * 2;
        const inner = spread * 0.42;
        const x1 = Math.cos(a) * inner;
        const y1 = Math.sin(a) * inner;
        const x2 = Math.cos(a) * spread;
        const y2 = Math.sin(a) * spread;
        return (
          <g key={i}>
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={i % 2 === 0 ? color : secondary}
              strokeWidth={3.2 * scale}
              strokeLinecap="round"
            />
            <circle cx={x2} cy={y2} r={2.8 * scale} fill="#FFF7CC" />
          </g>
        );
      })}
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* Main Composition                                                           */
/* -------------------------------------------------------------------------- */
export const NewYearGlowHUD: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / Math.max(1, fps);

  // Act timings (10.0s total)
  const mergeStart = 4.2;
  const mergeEnd = 5.6;

  const mergeProgress = interpolate(sec, [mergeStart, mergeEnd], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });

  // Top year labels fade out smoothly as the merge begins
  const labelsOpacity = interpolate(sec, [3.9, 4.5], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Left 2026 heartbeat cycle (repeats gently every 2.0s during Act 1)
  const leftBeat = (sec % 2.0) / 2.0;
  const leftHeartOpen = interpolate(
    leftBeat,
    [0.0, 0.35, 0.55, 0.85, 1.0],
    [0, 0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  // Right 2027 bead-to-heart pulse
  // Act 1: pulses nicely into the heart once around 1.4–2.5s
  // Act 2: after merging to center, pulses softly once more around 6.4–7.6s
  const rightPulse1 = interpolate(sec, [1.0, 1.5, 2.2, 2.75], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const rightPulse2 = interpolate(sec, [6.2, 6.75, 7.55, 8.15], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const beadScatter = Math.max(rightPulse1, rightPulse2);

  // Center position & scale for the golden 27 group
  const group27X = interpolate(mergeProgress, [0, 1], [1395, 960]);
  const group27Y = interpolate(mergeProgress, [0, 1], [545, 515]);
  const group27Scale = interpolate(mergeProgress, [0, 1], [1.0, 1.42]);

  // Whisper captions cross-fade smoothly
  const line1Opacity = interpolate(sec, [0.4, 0.9, 3.7, 4.25], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const line2Opacity = interpolate(sec, [5.5, 6.2, 9.6, 10.0], [0, 1, 1, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Firework burst progress values
  const fw1 = (sec - 2.35) / 1.1;
  const fw2 = (sec - 5.25) / 1.2;
  const fw3 = (sec - 7.8) / 1.3;
  const fw4 = (sec - 8.2) / 1.3;

  // Ambient soft gold starfield drifting gently in background
  const ambientStars = Array.from({ length: 34 }, (_, i) => {
    const x = pseudo(i * 19.3) * 1920;
    const baseY = pseudo(i * 23.7) * 1080;
    const y = (baseY + frame * (0.2 + pseudo(i) * 0.45)) % 1080;
    const twinkle = 0.25 + 0.55 * ((Math.sin(frame * 0.08 + i * 2.1) + 1) * 0.5);
    return { x, y, r: 1.5 + pseudo(i * 29.1) * 2.2, opacity: twinkle };
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#000000",
        overflow: "hidden",
        fontFamily: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
      }}
    >
      {/* Subtle warm radial glow behind the active centerpiece */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(circle at ${((group27X / 1920) * 100).toFixed(1)}% 49%, rgba(245, 184, 46, 0.10) 0%, rgba(236, 72, 153, 0.04) 28%, rgba(0, 0, 0, 0) 60%)`,
        }}
      />

      {/* Top side-by-side labels (Act 1 only) */}
      <div
        style={{
          position: "absolute",
          top: 112,
          left: 0,
          right: 0,
          display: "flex",
          opacity: labelsOpacity,
          pointerEvents: "none",
        }}
      >
        <div
          style={{
            width: "50%",
            textAlign: "center",
            color: "#F8FAFC",
            fontSize: 54,
            fontWeight: 800,
            letterSpacing: "0.06em",
          }}
        >
          {COPY.leftYear}
        </div>
        <div
          style={{
            width: "50%",
            textAlign: "center",
            color: "#FDE68A",
            fontSize: 54,
            fontWeight: 800,
            letterSpacing: "0.06em",
          }}
        >
          {COPY.rightYear}
        </div>
      </div>

      {/* Main full-canvas SVG stage */}
      <svg viewBox="0 0 1920 1080" style={{ width: "100%", height: "100%", display: "block" }}>
        <defs>
          {/* Glossy 3D studio gold balloon bead gradient */}
          <radialGradient id="nyGoldBead" cx="35%" cy="30%" r="65%">
            <stop offset="0%" stopColor="#FFF7CC" />
            <stop offset="40%" stopColor="#F8C645" />
            <stop offset="78%" stopColor="#D69214" />
            <stop offset="100%" stopColor="#8C5303" />
          </radialGradient>

          {/* Soft pink heart glow */}
          <filter id="nyHeartGlow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="12" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Faint ambient drifting starlight */}
        {ambientStars.map((st, idx) => (
          <circle key={idx} cx={st.x} cy={st.y} r={st.r} fill="#FDE68A" opacity={st.opacity * 0.45} />
        ))}

        {/* ---------------------------------------------------------------- */}
        {/* LEFT GROUP: 2026 playful confetti cloud -> simple heart -> merge */}
        {/* ---------------------------------------------------------------- */}
        <g>
          {LEFT_CONFETTI.map((c, idx) => {
            // During Act 1, shrink smoothly inward when the heart appears
            const contract = 1 - leftHeartOpen * 0.58;
            const driftX = Math.sin(frame * 0.04 + c.phase) * 8;
            const driftY = Math.cos(frame * 0.045 + c.phase) * 8;

            const act1X = 525 + c.x * contract + driftX;
            const act1Y = 545 + c.y * contract + driftY;

            // Sweep across into the golden centerpiece during merge
            const targetX = 960 + Math.cos(idx * 0.8) * 180;
            const targetY = 515 + Math.sin(idx * 0.8) * 120;
            const px = interpolate(mergeProgress, [0, 1], [act1X, targetX]);
            const py = interpolate(mergeProgress, [0, 1], [act1Y, targetY]);
            const pOpacity = interpolate(mergeProgress, [0, 0.72, 1], [1, 0.75, 0]);
            const fillColor = mergeProgress > 0.35 ? "#F8C645" : c.color;

            return c.isStar ? (
              <path
                key={idx}
                d={starPath(c.r * 1.45, c.r * 0.62)}
                fill={fillColor}
                opacity={pOpacity}
                transform={`translate(${px.toFixed(1)}, ${py.toFixed(1)}) rotate(${(c.rot + frame * 0.6).toFixed(1)})`}
              />
            ) : (
              <circle
                key={idx}
                cx={px}
                cy={py}
                r={c.r}
                fill={fillColor}
                opacity={pOpacity}
              />
            );
          })}

          {/* 2026 simple flat pink heart */}
          <path
            d={HEART_PATH}
            fill="#F43F5E"
            opacity={leftHeartOpen * (1 - mergeProgress)}
            transform={`translate(525, 545) scale(${(0.95 + leftHeartOpen * 0.25).toFixed(3)})`}
          />
        </g>

        {/* ---------------------------------------------------------------- */}
        {/* RIGHT / CENTER GROUP: Glossy Golden Beads "27" + Beating Heart   */}
        {/* ---------------------------------------------------------------- */}
        <g transform={`translate(${group27X.toFixed(1)}, ${group27Y.toFixed(1)}) scale(${group27Scale.toFixed(3)})`}>
          {/* Glowing pink heart revealed when the beads float apart */}
          <path
            d={HEART_PATH}
            fill="#EC4899"
            filter="url(#nyHeartGlow)"
            opacity={beadScatter}
            transform={`scale(${(0.65 + beadScatter * 0.72).toFixed(3)})`}
          />

          {/* Sculpted golden beads & stars forming "27" */}
          {GOLD_27_BEADS.map((b, idx) => {
            // Push every bead cleanly outward along its true angle from (0, 0) so none cover the heart
            const outAngle = Math.atan2(b.y, b.x);
            const burstDist = beadScatter * 115;
            const sway = Math.sin(frame * 0.055 + idx * 0.6) * (3 + beadScatter * 5);
            const bx = b.x + Math.cos(outAngle) * burstDist + sway;
            const by = b.y + Math.sin(outAngle) * burstDist + Math.cos(frame * 0.05 + idx) * 3;
            const scale = 1 - beadScatter * 0.22;

            return b.isStar ? (
              <path
                key={idx}
                d={starPath(b.r * 1.18, b.r * 0.54)}
                fill="url(#nyGoldBead)"
                transform={`translate(${bx.toFixed(1)}, ${by.toFixed(1)}) rotate(${(frame * 0.45 + idx * 14).toFixed(1)}) scale(${scale.toFixed(3)})`}
              />
            ) : (
              <circle
                key={idx}
                cx={bx}
                cy={by}
                r={b.r * scale}
                fill="url(#nyGoldBead)"
              />
            );
          })}
        </g>

        {/* Crisp celebratory firework bursts */}
        <FireworkBurst cx={1195} cy={385} progress={fw1} color="#EC4899" secondary="#FDE68A" scale={1.1} />
        <FireworkBurst cx={960} cy={500} progress={fw2} color="#FDE68A" secondary="#EC4899" scale={1.85} />
        <FireworkBurst cx={610} cy={330} progress={fw3} color="#EC4899" secondary="#F8C645" scale={1.35} />
        <FireworkBurst cx={1325} cy={355} progress={fw4} color="#F8C645" secondary="#EC4899" scale={1.25} />
      </svg>

      {/* Quiet bottom whisper lines */}
      <div
        style={{
          position: "absolute",
          bottom: 102,
          left: 0,
          right: 0,
          textAlign: "center",
          pointerEvents: "none",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            color: "rgba(248, 250, 252, 0.86)",
            fontFamily: 'Georgia, "Times New Roman", serif',
            fontStyle: "italic",
            fontSize: 34,
            letterSpacing: "0.01em",
            opacity: line1Opacity,
          }}
        >
          {COPY.line1}
        </div>
        <div
          style={{
            position: "absolute",
            inset: 0,
            color: "#FEF3C7",
            fontFamily: 'Georgia, "Times New Roman", serif',
            fontStyle: "italic",
            fontSize: 38,
            letterSpacing: "0.01em",
            opacity: line2Opacity,
          }}
        >
          {COPY.line2}
        </div>
      </div>

      {/* Subtle creator watermark tucked cleanly at the bottom */}
      <Watermark
        label={COPY.handle}
        variant="dark"
        style={{
          position: "absolute",
          bottom: 28,
          right: 42,
          fontSize: 17,
          fontWeight: 700,
          color: "rgba(248, 250, 252, 0.56)",
          letterSpacing: "0.06em",
        }}
      />
    </AbsoluteFill>
  );
};

