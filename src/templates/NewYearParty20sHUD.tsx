/**
 * src/templates/NewYearParty20sHUD.tsx
 * ====================================
 * Full 20-second festive New Year celebration (`1920×1080` landscape, 30fps,
 * 600 frames) with custom frame-synced stereo sound (`new_year_20s_sfx.wav`).
 *
 * 5-Act Story Arc:
 *   1. 0.0–3.5s:  Goodbye 2026 — warm memory emojis bouncing in around `2026`
 *   2. 3.5–6.8s:  Midnight countdown (`5 → 4 → 3 → 2 → 1`) with clock ticks
 *   3. 6.8–9.2s:  Tap the ❤️ — quiet empty outline bursts hot-pink with sparkle chime
 *   4. 9.2–13.8s: Festive emoji party (`🍾`, `🥂`, `🎉`, `🚀✨ 27`) with real SFX
 *   5. 13.8–20s:  Midnight skyline reflected on calm water, 7 stereo fireworks,
 *                 floating festive emojis, and gleaming `Happy New Year 2027`!
 *
 * Where to customize:
 *   - Edit text lines or handle in `COPY` below.
 *   - Adjust `MEMORY_EMOJIS` or `PARTY_MOMENTS` to swap emojis/phrases anytime.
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

const COPY = {
  goodbye: "goodbye 2026 — thank you for every little moment.",
  countdownLine: "here comes midnight…",
  tapLine: "tap the ❤️ for 2027",
  greeting: "Happy New Year",
  year: "2027",
  finaleWhisper: "wishing you love, peace & brighter nights ahead.",
  handle: "X @mujebolnedo",
};

const HEART_PATH =
  "M 0 58 C -8 50, -68 10, -68 -24 C -68 -50, -48 -68, -24 -68 C -10 -68, -3 -60, 0 -52 C 3 -60, 10 -68, 24 -68 C 48 -68, 68 -50, 68 -24 C 68 10, 8 50, 0 58 Z";

const pseudo = (seed: number) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
};

/* Act 1: Cozy 2026 memory emojis bouncing in around 2026 */
const MEMORY_EMOJIS = [
  { emoji: "☕", ts: 0.45, x: 470, y: 310, size: 92 },
  { emoji: "🎧", ts: 0.85, x: 1450, y: 320, size: 92 },
  { emoji: "💡", ts: 1.25, x: 380, y: 630, size: 88 },
  { emoji: "🌙", ts: 1.65, x: 1540, y: 620, size: 90 },
  { emoji: "😅", ts: 2.05, x: 760, y: 245, size: 80 },
  { emoji: "❤️", ts: 2.45, x: 1180, y: 245, size: 82 },
];

/* Act 4: Rapid joyful emoji moments synced to exact SFX */
const PARTY_MOMENTS = [
  { start: 9.20, end: 10.35, emoji: "🍾", label: "pop the bottles!", accent: "#34D399" },
  { start: 10.35, end: 11.50, emoji: "🥂", label: "to new beginnings", accent: "#FCD34D" },
  { start: 11.50, end: 12.65, emoji: "🎉", label: "bigger laughs", accent: "#F472B6" },
  { start: 12.65, end: 13.80, emoji: "🚀", label: "let's go 2027!", accent: "#38BDF8" },
];

/* Act 5: Layered skyline buildings */
const SKYLINE_Y = 820;
const BUILDINGS = (() => {
  const list: { x: number; w: number; h: number; spire?: boolean; windows: { dx: number; dy: number; warm: boolean }[] }[] = [];
  let cursor = -10;
  let i = 0;
  while (cursor < 1940) {
    const w = 52 + Math.floor(pseudo(i * 5.1) * 78);
    const distCenter = Math.abs(cursor + w / 2 - 960) / 960;
    const h = 76 + Math.floor((0.45 + 0.55 * distCenter) * (80 + pseudo(i * 9.7) * 145));
    const windows: { dx: number; dy: number; warm: boolean }[] = [];
    for (let wy = 18; wy < h - 18; wy += 20) {
      for (let wx = 12; wx < w - 16; wx += 18) {
        if (pseudo(i * 101 + wx * 3 + wy * 7) > 0.56) {
          windows.push({ dx: wx, dy: wy, warm: pseudo(wx + wy * 13 + i) > 0.28 });
        }
      }
    }
    list.push({ x: cursor, w, h, spire: pseudo(i * 17.3) > 0.72, windows });
    cursor += w - 4;
    i++;
  }
  return list;
})();

/* 7 choreographed sky fireworks matched to `analyze/make_newyear_20s_sfx.py` */
const FIREWORKS = [
  { startSec: 13.85, cx: 960, cy: 335, c1: "#FEF08A", c2: "#F59E0B", scale: 1.72, rays: 30, dur: 1.95 },
  { startSec: 14.55, cx: 360, cy: 300, c1: "#F472B6", c2: "#FDE68A", scale: 1.25, rays: 24, dur: 1.80 },
  { startSec: 15.25, cx: 1550, cy: 290, c1: "#34D399", c2: "#FDE68A", scale: 1.30, rays: 24, dur: 1.80 },
  { startSec: 16.05, cx: 580, cy: 255, c1: "#7DD3FC", c2: "#FBBF24", scale: 1.18, rays: 22, dur: 1.75 },
  { startSec: 16.85, cx: 1360, cy: 265, c1: "#EC4899", c2: "#FDE68A", scale: 1.22, rays: 24, dur: 1.80 },
  { startSec: 17.65, cx: 760, cy: 280, c1: "#FDE68A", c2: "#FB7185", scale: 1.15, rays: 22, dur: 1.70 },
  { startSec: 18.35, cx: 1180, cy: 280, c1: "#FCD34D", c2: "#FFFFFF", scale: 1.20, rays: 24, dur: 1.75 },
];

const STARS = Array.from({ length: 84 }, (_, i) => ({
  x: pseudo(i * 11.7) * 1920,
  y: pseudo(i * 17.3) * 760,
  r: 1.0 + pseudo(i * 23.1) * 1.9,
  phase: pseudo(i * 31.7) * Math.PI * 2,
}));

const CONFETTI_COLORS = ["#FACC15", "#EC4899", "#38BDF8", "#34D399", "#FDE68A", "#FB7185"];
const FLOATING_EMOJIS = ["✨", "🥳", "❤️", "🎊", "🥂", "🌟", "🎉", "💫"];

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
  const easeOut = 1 - Math.pow(1 - progress, 2.5);
  const fade = progress < 0.16 ? progress / 0.16 : 1 - (progress - 0.16) / 0.84;
  const droop = progress * progress * 52 * scale;
  const baseOpacity = reflect ? fade * 0.28 : fade;

  return (
    <g transform={`translate(${cx}, ${cy})`} opacity={baseOpacity}>
      {progress < 0.22 ? (
        <circle cx={0} cy={0} r={(16 + progress * 90) * scale} fill={c1} opacity={(1 - progress / 0.22) * 0.55} />
      ) : null}
      {Array.from({ length: rays }, (_, i) => {
        const angle = (i / rays) * Math.PI * 2 + (i % 3) * 0.08;
        const jitter = 0.72 + pseudo(cx + i * 7.3) * 0.42;
        const rHead = easeOut * 145 * scale * jitter;
        const rTail = Math.max(0, rHead - (26 + (1 - progress) * 28) * scale);
        return (
          <g key={i}>
            <line
              x1={Math.cos(angle) * rTail}
              y1={Math.sin(angle) * rTail + droop * 0.6}
              x2={Math.cos(angle) * rHead}
              y2={Math.sin(angle) * rHead + droop}
              stroke={i % 2 === 0 ? c1 : c2}
              strokeWidth={reflect ? 2.4 : 2.9 * scale * 0.72}
              strokeLinecap="round"
            />
            <circle cx={Math.cos(angle) * rHead} cy={Math.sin(angle) * rHead + droop} r={reflect ? 2.5 : 3.2} fill="#FFFFFF" />
          </g>
        );
      })}
    </g>
  );
};

export const NewYearParty20sHUD: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / Math.max(1, fps);

  /* Common quiet creator handle */
  const watermark = (
    <Watermark
      label={COPY.handle}
      variant="dark"
      style={{
        position: "absolute",
        bottom: 26,
        right: 40,
        fontSize: 17,
        fontWeight: 700,
        color: "rgba(248, 250, 252, 0.62)",
        letterSpacing: "0.06em",
        zIndex: 40,
      }}
    />
  );

  /* ---------------------------------------------------------------------- */
  /* ACT 1: Goodbye 2026 (0.0 – 3.5s)                                       */
  /* ---------------------------------------------------------------------- */
  if (sec < 3.5) {
    const fadeIn = interpolate(sec, [0, 0.45], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    const fadeOut = interpolate(sec, [3.05, 3.5], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    const alpha = Math.min(fadeIn, fadeOut);
    const numScale = spring({ frame, fps, config: { damping: 14, stiffness: 120 } });

    return (
      <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 45%, #1E1B4B 0%, #090D1A 65%, #02040A 100%)", overflow: "hidden", opacity: alpha }}>
        <Audio src={staticFile("audio/new_year_20s_sfx.wav")} />

        {/* Soft falling colorful confetti */}
        {Array.from({ length: 28 }, (_, i) => {
          const cx = pseudo(i * 4.7) * 1920;
          const cy = ((pseudo(i * 9.3) * 1080 + frame * (2.1 + pseudo(i) * 2.5)) % 1160) - 40;
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: cx,
                top: cy,
                width: 12,
                height: 20,
                borderRadius: 4,
                backgroundColor: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
                transform: `rotate(${frame * 3 + i * 33}deg)`,
                opacity: 0.72,
              }}
            />
          );
        })}

        {/* Bouncing memory emojis */}
        {MEMORY_EMOJIS.map((m, idx) => {
          const pop = sec >= m.ts ? spring({ frame: Math.round((sec - m.ts) * fps), fps, config: { damping: 10, stiffness: 180 } }) : 0;
          if (pop <= 0.01) return null;
          const bob = Math.sin(frame * 0.1 + idx) * 8;
          return (
            <div
              key={idx}
              style={{
                position: "absolute",
                left: m.x,
                top: m.y + bob,
                fontSize: m.size,
                transform: `translate(-50%, -50%) scale(${pop})`,
                filter: "drop-shadow(0 12px 24px rgba(0,0,0,0.45))",
              }}
            >
              {m.emoji}
            </div>
          );
        })}

        {/* Center 2026 title */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 18,
          }}
        >
          <div
            style={{
              fontFamily: 'Georgia, "Times New Roman", serif',
              fontSize: 220,
              fontWeight: 700,
              color: "#F8FAFC",
              letterSpacing: "0.04em",
              transform: `scale(${0.86 + numScale * 0.14})`,
              textShadow: "0 0 60px rgba(129, 140, 248, 0.45)",
            }}
          >
            2026
          </div>
          <div
            style={{
              fontFamily: 'Georgia, "Times New Roman", serif',
              fontStyle: "italic",
              fontSize: 40,
              color: "#E2E8F0",
            }}
          >
            {COPY.goodbye}
          </div>
        </div>
        {watermark}
      </AbsoluteFill>
    );
  }

  /* ---------------------------------------------------------------------- */
  /* ACT 2: Midnight Countdown 5 -> 4 -> 3 -> 2 -> 1 (3.5 – 6.8s)           */
  /* ---------------------------------------------------------------------- */
  if (sec < 6.8) {
    const tickTimes = [3.6, 4.2, 4.8, 5.4, 6.0];
    let currentIdx = 0;
    for (let i = 0; i < tickTimes.length; i++) {
      if (sec >= tickTimes[i]) currentIdx = i;
    }
    const displayNum = 5 - currentIdx;
    const localF = Math.max(0, Math.round((sec - tickTimes[currentIdx]) * fps));
    const pop = spring({ frame: localF, fps, config: { damping: 9, stiffness: 210 } });
    const ring = interpolate(localF, [0, 16], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

    return (
      <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 50%, #1E293B 0%, #060914 70%, #020308 100%)", alignItems: "center", justifyContent: "center" }}>
        <Audio src={staticFile("audio/new_year_20s_sfx.wav")} />

        {/* Pulsing golden clock ring */}
        <svg viewBox="0 0 600 600" style={{ position: "absolute", width: 620, height: 620 }}>
          <circle cx={300} cy={300} r={160 + ring * 110} fill="none" stroke="#FCD34D" strokeWidth={6 * (1 - ring)} opacity={1 - ring} />
          <circle cx={300} cy={300} r={210} fill="none" stroke="rgba(252,211,77,0.28)" strokeWidth={4} strokeDasharray="16 14" />
        </svg>

        <div
          style={{
            fontFamily: 'Georgia, "Times New Roman", serif',
            fontSize: 280,
            fontWeight: 700,
            color: displayNum === 1 ? "#EC4899" : "#FCD34D",
            transform: `scale(${0.7 + pop * 0.42})`,
            textShadow: displayNum === 1 ? "0 0 70px rgba(236,72,153,0.65)" : "0 0 60px rgba(252,211,77,0.5)",
          }}
        >
          {displayNum}
        </div>

        <div
          style={{
            position: "absolute",
            bottom: 120,
            fontFamily: 'Georgia, "Times New Roman", serif',
            fontStyle: "italic",
            fontSize: 38,
            color: "rgba(254, 243, 199, 0.9)",
          }}
        >
          {COPY.countdownLine}
        </div>
        {watermark}
      </AbsoluteFill>
    );
  }

  /* ---------------------------------------------------------------------- */
  /* ACT 3: Tap the Heart (6.8 – 9.2s)                                      */
  /* ---------------------------------------------------------------------- */
  if (sec < 9.2) {
    const tapSec = 7.6;
    const isTapped = sec >= tapSec;
    const pop = isTapped ? spring({ frame: Math.round((sec - tapSec) * fps), fps, config: { damping: 9, stiffness: 220 } }) : 0;
    const breathe = 1 + Math.sin(sec * 4.5) * 0.04;
    const ripple = interpolate(sec, [tapSec, tapSec + 0.65], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

    return (
      <AbsoluteFill style={{ backgroundColor: "#02040A", alignItems: "center", justifyContent: "center" }}>
        <Audio src={staticFile("audio/new_year_20s_sfx.wav")} />

        <svg viewBox="0 0 1920 1080" style={{ width: "100%", height: "100%" }}>
          <defs>
            <filter id="ny20PinkGlow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="16" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <g transform={`translate(960, 500) scale(${isTapped ? 0.95 + pop * 0.42 : breathe})`}>
            {isTapped && ripple < 1 ? (
              <circle cx={0} cy={-4} r={60 + ripple * 190} fill="none" stroke="#EC4899" strokeWidth={6 * (1 - ripple)} opacity={1 - ripple} />
            ) : null}
            <path
              d={HEART_PATH}
              fill={isTapped ? "#EC4899" : "rgba(255,255,255,0.03)"}
              stroke={isTapped ? "#FBCFE8" : "rgba(248, 250, 252, 0.9)"}
              strokeWidth={isTapped ? 2 : 5}
              filter={isTapped ? "url(#ny20PinkGlow)" : undefined}
            />
          </g>
        </svg>

        {/* Bursting little heart/sparkle emojis on tap */}
        {isTapped
          ? ["❤️", "✨", "💖", "✨", "🥳", "💫"].map((em, i) => {
              const a = (i / 6) * Math.PI * 2;
              const dist = interpolate(sec, [tapSec, tapSec + 0.9], [20, 290], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
              const op = interpolate(sec, [tapSec, tapSec + 0.25, 9.0, 9.2], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
              return (
                <div
                  key={i}
                  style={{
                    position: "absolute",
                    left: 960 + Math.cos(a) * dist,
                    top: 495 + Math.sin(a) * dist,
                    fontSize: 64,
                    transform: "translate(-50%, -50%)",
                    opacity: op,
                  }}
                >
                  {em}
                </div>
              );
            })
          : null}

        <div
          style={{
            position: "absolute",
            bottom: 120,
            fontFamily: 'Georgia, "Times New Roman", serif',
            fontStyle: "italic",
            fontSize: 40,
            color: "#F8FAFC",
          }}
        >
          {COPY.tapLine}
        </div>
        {watermark}
      </AbsoluteFill>
    );
  }

  /* ---------------------------------------------------------------------- */
  /* ACT 4: Rapid Festive Emoji Party (9.2 – 13.8s)                         */
  /* ---------------------------------------------------------------------- */
  if (sec < 13.8) {
    const active = PARTY_MOMENTS.find((m) => sec >= m.start && sec < m.end) ?? PARTY_MOMENTS[PARTY_MOMENTS.length - 1];
    const localF = Math.max(0, Math.round((sec - active.start) * fps));
    const pop = spring({ frame: localF, fps, config: { damping: 9, stiffness: 200 } });
    const tilt = Math.sin(localF * 0.28) * 10;

    return (
      <AbsoluteFill
        style={{
          backgroundColor: "#040712",
          backgroundImage: `radial-gradient(circle at 50% 45%, ${active.accent}33 0%, rgba(9, 13, 26, 0.92) 48%, #02040A 100%)`,
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
      >
        <Audio src={staticFile("audio/new_year_20s_sfx.wav")} />

        {/* Explosive confetti ring */}
        {Array.from({ length: 32 }, (_, i) => {
          const a = (i / 32) * Math.PI * 2;
          const dist = 120 + interpolate(localF, [0, 28], [0, 420], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
          const op = interpolate(localF, [0, 8, 28], [0, 0.95, 0.1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: 960 + Math.cos(a) * dist,
                top: 470 + Math.sin(a) * dist,
                width: 14,
                height: 22,
                borderRadius: 4,
                backgroundColor: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
                transform: `rotate(${localF * 6 + i * 25}deg)`,
                opacity: op,
              }}
            />
          );
        })}

        {/* Giant popping celebratory emoji */}
        <div
          style={{
            fontSize: 270,
            transform: `translateY(-40px) scale(${0.45 + pop * 0.65}) rotate(${tilt}deg)`,
            filter: "drop-shadow(0 24px 48px rgba(0,0,0,0.55))",
          }}
        >
          {active.emoji}
        </div>

        {/* Bold playful caption */}
        <div
          style={{
            position: "absolute",
            bottom: 138,
            padding: "12px 34px",
            borderRadius: 999,
            backgroundColor: "rgba(15, 23, 42, 0.85)",
            border: `3px solid ${active.accent}`,
            color: "#FFFFFF",
            fontSize: 48,
            fontWeight: 900,
            letterSpacing: "0.02em",
            transform: `scale(${0.86 + pop * 0.14})`,
          }}
        >
          {active.label}
        </div>
        {watermark}
      </AbsoluteFill>
    );
  }

  /* ---------------------------------------------------------------------- */
  /* ACT 5: Grand Midnight Skyline Finale (13.8 – 20.0s)                    */
  /* ---------------------------------------------------------------------- */
  const finSec = sec - 13.8;
  const skylineOpacity = interpolate(finSec, [0, 0.7], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const skylineRise = interpolate(finSec, [0, 0.75], [50, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  const titleOpacity = interpolate(finSec, [0.25, 0.95], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const titleScale = interpolate(finSec, [0.25, 1.15], [0.88, 1.0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  const whisperOpacity = interpolate(finSec, [1.5, 2.3], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  const skyGlow = FIREWORKS.reduce((acc, fw) => {
    const p = (sec - fw.startSec) / fw.dur;
    if (p <= 0 || p >= 1) return acc;
    return acc + Math.sin(p * Math.PI) * (fw.scale > 1.4 ? 0.24 : 0.12);
  }, 0);

  return (
    <AbsoluteFill style={{ backgroundColor: "#02040A", overflow: "hidden" }}>
      <Audio src={staticFile("audio/new_year_20s_sfx.wav")} />

      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(circle at 50% 38%, rgba(245, 184, 46, ${skyGlow.toFixed(3)}) 0%, rgba(23, 37, 84, 0.35) 42%, rgba(2, 4, 10, 1) 82%)`,
        }}
      />

      <svg viewBox="0 0 1920 1080" style={{ width: "100%", height: "100%", display: "block" }}>
        <defs>
          <linearGradient id="ny20Gold" x1="0" y1="0" x2="0.2" y2="1">
            <stop offset="0%" stopColor="#FFFBEB" />
            <stop offset="32%" stopColor="#FCD34D" />
            <stop offset="68%" stopColor="#D97706" />
            <stop offset="100%" stopColor="#FEF08A" />
          </linearGradient>
          <filter id="ny20TextGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="12" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <clipPath id="ny20WaterClip">
            <rect x={0} y={SKYLINE_Y} width={1920} height={1080 - SKYLINE_Y} />
          </clipPath>
        </defs>

        {STARS.map((st, idx) => {
          const tw = 0.25 + 0.65 * ((Math.sin(frame * 0.08 + st.phase) + 1) * 0.5);
          return <circle key={idx} cx={st.x} cy={st.y} r={st.r} fill="#F8FAFC" opacity={tw * 0.78} />;
        })}

        {FIREWORKS.map((fw, idx) => (
          <SkyFirework key={idx} cx={fw.cx} cy={fw.cy} progress={(sec - fw.startSec) / fw.dur} c1={fw.c1} c2={fw.c2} scale={fw.scale} rays={fw.rays} />
        ))}

        {/* Reflective midnight water */}
        <g clipPath="url(#ny20WaterClip)" opacity={skylineOpacity}>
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
          {Array.from({ length: 14 }, (_, i) => {
            const wy = SKYLINE_Y + 14 + i * 18;
            const shift = Math.sin(frame * 0.06 + i * 1.4) * 32;
            return <line key={i} x1={320 + shift + i * 24} y1={wy} x2={1600 + shift - i * 24} y2={wy} stroke="rgba(253, 230, 138, 0.09)" strokeWidth={2} />;
          })}
        </g>

        {/* City skyline silhouette */}
        <g opacity={skylineOpacity} transform={`translate(0, ${skylineRise.toFixed(1)})`}>
          {BUILDINGS.map((b, i) => (
            <g key={i}>
              <rect x={b.x} y={SKYLINE_Y - b.h} width={b.w} height={b.h + 4} fill="#060A14" />
              {b.spire ? (
                <line x1={b.x + b.w / 2} y1={SKYLINE_Y - b.h} x2={b.x + b.w / 2} y2={SKYLINE_Y - b.h - 28} stroke="#0B1324" strokeWidth={3} />
              ) : null}
              {b.windows.map((win, wi) => (
                <rect key={wi} x={b.x + win.dx} y={SKYLINE_Y - b.h + win.dy} width={6} height={8} rx={1} fill={win.warm ? "#FDE68A" : "#E0F2FE"} opacity={0.5} />
              ))}
            </g>
          ))}
          <line x1={0} y1={SKYLINE_Y} x2={1920} y2={SKYLINE_Y} stroke="rgba(253, 230, 138, 0.35)" strokeWidth={2} />
        </g>

        {/* Monumental golden Happy New Year 2027 */}
        <g transform={`translate(960, 446) scale(${titleScale.toFixed(3)})`} opacity={titleOpacity} filter="url(#ny20TextGlow)">
          <text x={0} y={-52} textAnchor="middle" fill="#FFFBEB" fontFamily='Georgia, "Times New Roman", serif' fontStyle="italic" fontSize={74} fontWeight={700}>
            {COPY.greeting}
          </text>
          <text x={0} y={128} textAnchor="middle" fill="url(#ny20Gold)" fontFamily='Georgia, "Times New Roman", serif' fontSize={214} fontWeight={700} letterSpacing="0.05em">
            {COPY.year}
          </text>
        </g>
      </svg>

      {/* Joyful floating emojis drifting softly across the night sky */}
      {FLOATING_EMOJIS.map((em, i) => {
        const fx = 160 + i * 228 + Math.sin(frame * 0.04 + i) * 26;
        const fy = 120 + (i % 2) * 85 + Math.cos(frame * 0.05 + i * 1.3) * 20;
        const op = interpolate(finSec, [0.4 + i * 0.1, 1.0 + i * 0.1], [0, 0.9], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: fx,
              top: fy,
              fontSize: 54,
              transform: "translate(-50%, -50%)",
              opacity: op,
            }}
          >
            {em}
          </div>
        );
      })}

      {/* Warm closing wish */}
      <div
        style={{
          position: "absolute",
          bottom: 124,
          left: 0,
          right: 0,
          textAlign: "center",
          color: "rgba(254, 243, 199, 0.92)",
          fontFamily: 'Georgia, "Times New Roman", serif',
          fontStyle: "italic",
          fontSize: 36,
          opacity: whisperOpacity,
          textShadow: "0 4px 20px rgba(0,0,0,0.85)",
        }}
      >
        {COPY.finaleWhisper}
      </div>
      {watermark}
    </AbsoluteFill>
  );
};

