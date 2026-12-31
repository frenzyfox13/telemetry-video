/**
 * src/templates/NewYearSkylineHUD.tsx
 * ===================================
 * "Tap the Heart → Midnight Skyline" (`1920×1080` landscape, 8.0s, 30fps)
 * with frame-synced custom stereo sound (`public/audio/new_year_skyline_sfx.wav`).
 *
 * Choreography:
 *   - 0.00–1.00s: Quiet starry night sky with a glowing empty X-style heart
 *                 outline waiting in the center.
 *   - 1.00–1.75s: Crisp tap ripple + hot-pink heart ignition + golden rocket
 *                 launching upward into the sky.
 *   - 1.75–8.00s: Layered dark city skyline reflected on calm rippling water,
 *                 5 stereo-panned sky fireworks blooming above, and gleaming
 *                 golden `Happy New Year 2027` revealed out of glowing sparks!
 *
 * Where to customize:
 *   - Edit headline, whisper line, or handle in `TEXT` below.
 *   - Re-time `FIREWORKS` in parallel with `analyze/make_newyear_sfx.py`.
 */

import React from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Watermark } from "../components/Watermark";

const TEXT = {
  greeting: "Happy New Year",
  year: "2027",
  whisper: "here's to brighter nights ahead.",
  handle: "X @mujebolnedo",
};

const HEART_PATH =
  "M 0 58 C -8 50, -68 10, -68 -24 C -68 -50, -48 -68, -24 -68 C -10 -68, -3 -60, 0 -52 C 3 -60, 10 -68, 24 -68 C 48 -68, 68 -50, 68 -24 C 68 10, 8 50, 0 58 Z";

const pseudo = (seed: number) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
};

/* Pre-built skyline buildings along the bottom horizon (y = 820) */
interface Building {
  x: number;
  w: number;
  h: number;
  spire?: boolean;
  windows: { dx: number; dy: number; warm: boolean }[];
}

const SKYLINE_Y = 815;
const BUILDINGS: Building[] = (() => {
  const list: Building[] = [];
  let cursor = -10;
  let i = 0;
  while (cursor < 1940) {
    const w = 52 + Math.floor(pseudo(i * 5.1) * 78);
    // Keep outer edges slightly taller for a sweeping amphitheater skyline frame
    const distCenter = Math.abs(cursor + w / 2 - 960) / 960;
    const h = 76 + Math.floor((0.45 + 0.55 * distCenter) * (80 + pseudo(i * 9.7) * 145));
    const windows: { dx: number; dy: number; warm: boolean }[] = [];
    for (let wy = 18; wy < h - 18; wy += 20) {
      for (let wx = 12; wx < w - 16; wx += 18) {
        if (pseudo(i * 101 + wx * 3 + wy * 7) > 0.58) {
          windows.push({ dx: wx, dy: wy, warm: pseudo(wx + wy * 13 + i) > 0.3 });
        }
      }
    }
    list.push({ x: cursor, w, h, spire: pseudo(i * 17.3) > 0.72, windows });
    cursor += w - 4;
    i++;
  }
  return list;
})();

/* 5 choreographed firework bursts — matched to `analyze/make_newyear_sfx.py` */
const FIREWORKS = [
  { startSec: 1.75, cx: 960, cy: 360, c1: "#FEF08A", c2: "#F59E0B", scale: 1.65, rays: 30, dur: 1.9 },
  { startSec: 2.35, cx: 380, cy: 310, c1: "#F472B6", c2: "#FDE68A", scale: 1.18, rays: 24, dur: 1.7 },
  { startSec: 3.05, cx: 1540, cy: 295, c1: "#34D399", c2: "#FDE68A", scale: 1.25, rays: 24, dur: 1.7 },
  { startSec: 4.35, cx: 520, cy: 265, c1: "#7DD3FC", c2: "#FBBF24", scale: 1.12, rays: 22, dur: 1.7 },
  { startSec: 5.40, cx: 1410, cy: 270, c1: "#EC4899", c2: "#FDE68A", scale: 1.22, rays: 24, dur: 1.8 },
];

/* Crisp layered firework burst with trailing spark dots */
const SkyFirework: React.FC<{
  cx: number;
  cy: number;
  progress: number;
  c1: string;
  c2: string;
  scale: number;
  rays: number;
  reflect?: boolean;
}> = ({ cx, cy, progress, c1, c2, scale, rays, reflect = false }) => {
  if (progress <= 0 || progress >= 1) return null;
  const easeOut = 1 - Math.pow(1 - progress, 2.6);
  const fade = progress < 0.16 ? progress / 0.16 : 1 - (progress - 0.16) / 0.84;
  const droop = progress * progress * 52 * scale;
  const baseOpacity = reflect ? fade * 0.28 : fade;

  return (
    <g transform={`translate(${cx}, ${cy})`} opacity={baseOpacity}>
      {/* Soft center flash on initial detonation */}
      {progress < 0.22 ? (
        <circle cx={0} cy={0} r={(16 + progress * 90) * scale} fill={c1} opacity={(1 - progress / 0.22) * 0.55} />
      ) : null}

      {Array.from({ length: rays }, (_, i) => {
        const angle = (i / rays) * Math.PI * 2 + (i % 3) * 0.08;
        const jitter = 0.72 + pseudo(cx + i * 7.3) * 0.42;
        const rHead = easeOut * 145 * scale * jitter;
        const rTail = Math.max(0, rHead - (26 + (1 - progress) * 28) * scale);

        const x1 = Math.cos(angle) * rTail;
        const y1 = Math.sin(angle) * rTail + droop * 0.6;
        const x2 = Math.cos(angle) * rHead;
        const y2 = Math.sin(angle) * rHead + droop;
        const color = i % 2 === 0 ? c1 : c2;

        return (
          <g key={i}>
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={color}
              strokeWidth={reflect ? 2.4 : 2.8 * scale * 0.75}
              strokeLinecap="round"
              opacity={0.9}
            />
            <circle cx={x2} cy={y2} r={reflect ? 2.6 : 3.2} fill="#FFFFFF" />
          </g>
        );
      })}
    </g>
  );
};

/* Distant shimmering night stars */
const STARS = Array.from({ length: 78 }, (_, i) => ({
  x: pseudo(i * 11.7) * 1920,
  y: pseudo(i * 17.3) * 760,
  r: 1.0 + pseudo(i * 23.1) * 1.9,
  phase: pseudo(i * 31.7) * Math.PI * 2,
}));

export const NewYearSkylineHUD: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / Math.max(1, fps);

  // Heart tap & ignition
  const tapSec = 1.0;
  const tapProgress = Math.max(0, (sec - tapSec) / 0.55);
  const heartPop = sec >= tapSec
    ? spring({ frame: Math.round((sec - tapSec) * fps), fps, config: { damping: 10, stiffness: 220 } })
    : 0;
  const heartOpacity = interpolate(sec, [0, 0.25, 1.25, 1.55], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const idleBreathe = sec < tapSec ? 1 + Math.sin(sec * 3.8) * 0.04 : 1;

  // Tap ripple ring expanding right as the heart is clicked
  const rippleProgress = interpolate(sec, [tapSec, tapSec + 0.55], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  // Rising golden firework launch trail (1.12s -> 1.75s)
  const rocketProgress = interpolate(sec, [1.12, 1.75], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.quad),
  });
  const rocketY = interpolate(rocketProgress, [0, 1], [540, 360]);

  // Skyline & water gently emerge as the sky lights up
  const skylineOpacity = interpolate(sec, [1.35, 2.1], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const skylineRise = interpolate(sec, [1.35, 2.15], [55, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  // Golden "Happy New Year 2027" reveal right after the grand center burst
  const titleOpacity = interpolate(sec, [1.88, 2.65], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const titleScale = interpolate(sec, [1.88, 2.85], [0.88, 1.0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  // Soft whisper line below 2027
  const whisperOpacity = interpolate(sec, [3.6, 4.4], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Gentle sky brightness bloom during peak firework bursts
  const skyGlow = FIREWORKS.reduce((acc, fw) => {
    const p = (sec - fw.startSec) / fw.dur;
    if (p <= 0 || p >= 1) return acc;
    return acc + Math.sin(p * Math.PI) * (fw.scale > 1.4 ? 0.24 : 0.12);
  }, 0);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#02040A",
        overflow: "hidden",
        fontFamily: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
      }}
    >
      {/* Frame-synced custom stereo sound effects */}
      <Audio src={staticFile("audio/new_year_skyline_sfx.wav")} />

      {/* Midnight sky backdrop brightening softly with each firework */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(circle at 50% 38%, rgba(245, 184, 46, ${skyGlow.toFixed(3)}) 0%, rgba(23, 37, 84, 0.35) 42%, rgba(2, 4, 10, 1) 82%)`,
        }}
      />

      {/* Main full-bleed SVG stage */}
      <svg viewBox="0 0 1920 1080" style={{ width: "100%", height: "100%", display: "block" }}>
        <defs>
          {/* Metallic shimmering gold gradient for 2027 */}
          <linearGradient id="ny27Gold" x1="0" y1="0" x2="0.2" y2="1">
            <stop offset="0%" stopColor="#FFFBEB" />
            <stop offset="32%" stopColor="#FCD34D" />
            <stop offset="68%" stopColor="#D97706" />
            <stop offset="100%" stopColor="#FEF08A" />
          </linearGradient>

          <filter id="nyPinkGlow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="14" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <filter id="nyTextGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="12" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          {/* Calm dark water reflection clip */}
          <clipPath id="waterClip">
            <rect x={0} y={SKYLINE_Y} width={1920} height={1080 - SKYLINE_Y} />
          </clipPath>
        </defs>

        {/* Distant twinkling stars */}
        {STARS.map((st, idx) => {
          const tw = 0.2 + 0.7 * ((Math.sin(frame * 0.08 + st.phase) + 1) * 0.5);
          return <circle key={idx} cx={st.x} cy={st.y} r={st.r} fill="#F8FAFC" opacity={tw * 0.75} />;
        })}

        {/* Sky firework bursts */}
        {FIREWORKS.map((fw, idx) => (
          <SkyFirework
            key={idx}
            cx={fw.cx}
            cy={fw.cy}
            progress={(sec - fw.startSec) / fw.dur}
            c1={fw.c1}
            c2={fw.c2}
            scale={fw.scale}
            rays={fw.rays}
          />
        ))}

        {/* Golden launch rocket flying from heart up to center burst */}
        {sec >= 1.12 && sec <= 1.75 ? (
          <g>
            <line
              x1={960}
              y1={rocketY + 62}
              x2={960}
              y2={rocketY}
              stroke="#FEF08A"
              strokeWidth={4}
              strokeLinecap="round"
              opacity={0.85}
            />
            <circle cx={960} cy={rocketY} r={6} fill="#FFFFFF" filter="url(#nyTextGlow)" />
          </g>
        ) : null}

        {/* Water reflections of the fireworks */}
        <g clipPath="url(#waterClip)" opacity={skylineOpacity}>
          {/* Deep reflective midnight water */}
          <rect x={0} y={SKYLINE_Y} width={1920} height={1080 - SKYLINE_Y} fill="#040814" />
          {FIREWORKS.map((fw, idx) => {
            const waveShift = Math.sin(frame * 0.14 + idx) * 14;
            return (
              <SkyFirework
                key={idx}
                cx={fw.cx + waveShift}
                cy={SKYLINE_Y + (SKYLINE_Y - fw.cy) * 0.36}
                progress={(sec - fw.startSec) / fw.dur}
                c1={fw.c1}
                c2={fw.c2}
                scale={fw.scale * 0.9}
                rays={Math.floor(fw.rays * 0.6)}
                reflect
              />
            );
          })}
          {/* Soft horizontal water shimmer lines */}
          {Array.from({ length: 14 }, (_, i) => {
            const wy = SKYLINE_Y + 14 + i * 18;
            const shift = Math.sin(frame * 0.06 + i * 1.4) * 32;
            return (
              <line
                key={i}
                x1={320 + shift + i * 24}
                y1={wy}
                x2={1600 + shift - i * 24}
                y2={wy}
                stroke="rgba(253, 230, 138, 0.09)"
                strokeWidth={2}
              />
            );
          })}
        </g>

        {/* Layered dark city skyline + glowing window lights */}
        <g opacity={skylineOpacity} transform={`translate(0, ${skylineRise.toFixed(1)})`}>
          {BUILDINGS.map((b, i) => (
            <g key={i}>
              <rect x={b.x} y={SKYLINE_Y - b.h} width={b.w} height={b.h + 4} fill="#060A14" />
              {b.spire ? (
                <line
                  x1={b.x + b.w / 2}
                  y1={SKYLINE_Y - b.h}
                  x2={b.x + b.w / 2}
                  y2={SKYLINE_Y - b.h - 28}
                  stroke="#0B1324"
                  strokeWidth={3}
                />
              ) : null}
              {b.windows.map((win, wi) => (
                <rect
                  key={wi}
                  x={b.x + win.dx}
                  y={SKYLINE_Y - b.h + win.dy}
                  width={6}
                  height={8}
                  rx={1}
                  fill={win.warm ? "#FDE68A" : "#E0F2FE"}
                  opacity={0.48}
                />
              ))}
            </g>
          ))}
          {/* Subtle glowing waterline */}
          <line x1={0} y1={SKYLINE_Y} x2={1920} y2={SKYLINE_Y} stroke="rgba(253, 230, 138, 0.35)" strokeWidth={2} />
        </g>

        {/* Opening empty X-style heart outline -> tapped hot-pink ignition */}
        {heartOpacity > 0.01 ? (
          <g transform={`translate(960, 520) scale(${(sec >= tapSec ? 0.95 + heartPop * 0.34 : idleBreathe).toFixed(3)})`} opacity={heartOpacity}>
            {/* Expanding ripple ring on tap */}
            {tapProgress > 0 && rippleProgress < 1 ? (
              <circle
                cx={0}
                cy={-4}
                r={58 + rippleProgress * 125}
                fill="none"
                stroke="#EC4899"
                strokeWidth={5 * (1 - rippleProgress)}
                opacity={1 - rippleProgress}
              />
            ) : null}

            <path
              d={HEART_PATH}
              fill={sec >= tapSec ? "#EC4899" : "rgba(255,255,255,0.03)"}
              stroke={sec >= tapSec ? "#FBCFE8" : "rgba(248, 250, 252, 0.85)"}
              strokeWidth={sec >= tapSec ? 2 : 5}
              filter={sec >= tapSec ? "url(#nyPinkGlow)" : undefined}
            />
          </g>
        ) : null}

        {/* Monumental golden "Happy New Year 2027" above the skyline */}
        {titleOpacity > 0.01 ? (
          <g
            transform={`translate(960, 448) scale(${titleScale.toFixed(3)})`}
            opacity={titleOpacity}
            filter="url(#nyTextGlow)"
          >
            <text
              x={0}
              y={-52}
              textAnchor="middle"
              fill="#FFFBEB"
              fontFamily='Georgia, "Times New Roman", serif'
              fontStyle="italic"
              fontSize={74}
              fontWeight={700}
              letterSpacing="0.02em"
            >
              {TEXT.greeting}
            </text>
            <text
              x={0}
              y={128}
              textAnchor="middle"
              fill="url(#ny27Gold)"
              fontFamily='Georgia, "Times New Roman", serif'
              fontSize={214}
              fontWeight={700}
              letterSpacing="0.05em"
            >
              {TEXT.year}
            </text>
          </g>
        ) : null}
      </svg>

      {/* Soft whisper line floating calmly above the dark water */}
      <div
        style={{
          position: "absolute",
          bottom: 132,
          left: 0,
          right: 0,
          textAlign: "center",
          color: "rgba(254, 243, 199, 0.88)",
          fontFamily: 'Georgia, "Times New Roman", serif',
          fontStyle: "italic",
          fontSize: 34,
          letterSpacing: "0.02em",
          opacity: whisperOpacity,
          textShadow: "0 4px 20px rgba(0,0,0,0.8)",
          pointerEvents: "none",
        }}
      >
        {TEXT.whisper}
      </div>

      {/* Quiet watermark tucked neatly in the corner */}
      <Watermark
        label={TEXT.handle}
        variant="dark"
        style={{
          position: "absolute",
          bottom: 28,
          right: 42,
          fontSize: 17,
          fontWeight: 700,
          color: "rgba(248, 250, 252, 0.62)",
          letterSpacing: "0.06em",
        }}
      />
    </AbsoluteFill>
  );
};

