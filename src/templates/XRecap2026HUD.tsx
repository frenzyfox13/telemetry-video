/**
 * src/templates/XRecap2026HUD.tsx
 * ===============================
 * Sleek dark-mode editorial recap of **how X changed people's lives in 2026**
 * (`1920×1080` landscape, 30.0s, 30fps, music + synced SFX only — no voice).
 *
 * Grounded in real 2026 milestones:
 *   - 0.0–4.0s:   Hook — glowing X -> `2026` ("this year, one post changed lives.")
 *   - 4.0–9.2s:   Build in Public — founders meeting customers & backers via DMs
 *   - 9.2–14.4s:  Original Voices Won — SEP 2026 Original Content Rewards + $3k Video Kickstart
 *   - 14.4–19.6s: One Phone = A Studio — React with Video, Clip Sharing, 20-Item Carousels, Live Studio
 *   - 19.6–24.6s: AI in Everyday Hands — Grok discovery, translation, Grok Bots & X Money
 *   - 24.6–30.0s: Human Closing Heart — glowing ❤️ + 2027 ("still about one honest post finding the right person.")
 *
 * Where to customize:
 *   - Tweak headlines, subtitles, or handle inside `COPY` below.
 *   - Re-time cuts in parallel with `analyze/make_x_recap_music.py`.
 */

import React from "react";
import {
  AbsoluteFill,
  Audio,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Watermark } from "../components/Watermark";

const COPY = {
  handle: "X @mujebolnedo",
  hookSub: "this year, one post changed lives.",
  bipTitle: "Build in Public",
  bipSub: "no PR team. no big office. just your voice.",
  origTitle: "Original Voices Won",
  origSub: "SEP 2026 · Original Content Rewards replaced reply-bait payouts",
  studioTitle: "One Phone = A Studio",
  studioSub: "built for creators who press record and share what's real",
  aiTitle: "AI in Everyday Hands",
  aiSub: "Grok + X Money opened new doors for everyday builders",
  closeLine: "still about one honest post finding the right person.",
};

const HEART_PATH =
  "M 0 58 C -8 50, -68 10, -68 -24 C -68 -50, -48 -68, -24 -68 C -10 -68, -3 -60, 0 -52 C 3 -60, 10 -68, 24 -68 C 48 -68, 68 -50, 68 -24 C 68 10, 8 50, 0 58 Z";

const pseudo = (seed: number) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
};

/* Crisp official-style minimalist X mark */
const XMark: React.FC<{ size?: number; color?: string; style?: React.CSSProperties }> = ({
  size = 180,
  color = "#FFFFFF",
  style,
}) => (
  <svg viewBox="0 0 24 24" width={size} height={size} style={style}>
    <path
      fill={color}
      d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"
    />
  </svg>
);

const GOLD = "#FCD34D";
const CYAN = "#38BDF8";
const PINK = "#EC4899";

export const XRecap2026HUD: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / Math.max(1, fps);

  const watermark = (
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
        zIndex: 50,
      }}
    />
  );

  // Thin top progress hairline across the full 30s story
  const progressBar = (
    <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 4, backgroundColor: "rgba(255,255,255,0.08)", zIndex: 50 }}>
      <div style={{ width: `${Math.min(100, (sec / 30.0) * 100)}%`, height: "100%", background: `linear-gradient(90deg, ${GOLD}, #FFFFFF)` }} />
    </div>
  );

  /* Ambient subtle starlight */
  const ambientBg = (
    <svg viewBox="0 0 1920 1080" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}>
      {Array.from({ length: 42 }, (_, i) => {
        const x = pseudo(i * 11.3) * 1920;
        const y = (pseudo(i * 17.9) * 1080 + frame * (0.15 + pseudo(i) * 0.35)) % 1080;
        const op = 0.14 + 0.3 * ((Math.sin(frame * 0.06 + i) + 1) * 0.5);
        return <circle key={i} cx={x} cy={y} r={1.4 + pseudo(i * 3) * 1.4} fill="#FDE68A" opacity={op} />;
      })}
    </svg>
  );

  /* ---------------------------------------------------------------------- */
  /* SCENE 1: Opening Hook — Animated X Logo Crossing In (0.0 – 4.0s)       */
  /* ---------------------------------------------------------------------- */
  if (sec < 4.0) {
    const pop = spring({ frame, fps, config: { damping: 14, stiffness: 120 } });
    const slash1 = interpolate(sec, [0.05, 0.72], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    const slash2 = interpolate(sec, [0.35, 1.02], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    const ringPulse = (Math.sin(frame * 0.14) + 1) * 0.5;
    const yearReveal = spring({ frame: Math.max(0, Math.round((sec - 0.85) * fps)), fps, config: { damping: 13, stiffness: 130 } });
    const fadeOut = interpolate(sec, [3.55, 4.0], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

    return (
      <AbsoluteFill style={{ backgroundColor: "#000000", alignItems: "center", justifyContent: "center", opacity: fadeOut }}>
        <Audio src={staticFile("audio/x_2026_recap_music.wav")} />
        {progressBar}
        {ambientBg}

        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 36, transform: `scale(${0.92 + pop * 0.08})` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 46 }}>
            {/* Animated X logo: dual crossing light strokes locking into the solid mark */}
            <div style={{ position: "relative", width: 200, height: 200, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg viewBox="0 0 220 220" width={220} height={220} style={{ position: "absolute" }}>
                <circle cx={110} cy={110} r={90 + ringPulse * 12} fill="none" stroke={GOLD} strokeWidth={2.5} opacity={0.35 - ringPulse * 0.18} />
                <line
                  x1={38}
                  y1={38}
                  x2={38 + 144 * slash1}
                  y2={38 + 144 * slash1}
                  stroke="#FFFFFF"
                  strokeWidth={24}
                  strokeLinecap="square"
                  opacity={1 - Math.max(0, (sec - 1.1) * 3)}
                />
                <line
                  x1={182}
                  y1={38}
                  x2={182 - 144 * slash2}
                  y2={38 + 144 * slash2}
                  stroke="#FFFFFF"
                  strokeWidth={10}
                  strokeLinecap="square"
                  opacity={1 - Math.max(0, (sec - 1.1) * 3)}
                />
              </svg>
              <XMark
                size={164}
                color="#FFFFFF"
                style={{
                  opacity: interpolate(sec, [0.85, 1.25], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
                  transform: `scale(${0.82 + yearReveal * 0.18}) rotate(${(1 - yearReveal) * -12}deg)`,
                  filter: "drop-shadow(0 0 42px rgba(255,255,255,0.34))",
                }}
              />
            </div>

            <div style={{ width: 3, height: 120, backgroundColor: "rgba(255,255,255,0.22)", opacity: yearReveal }} />
            <span
              style={{
                fontFamily: 'Georgia, "Times New Roman", serif',
                fontSize: 168,
                fontWeight: 700,
                color: GOLD,
                letterSpacing: "0.02em",
                opacity: yearReveal,
                transform: `translateX(${(1 - yearReveal) * 32}px)`,
                textShadow: "0 0 60px rgba(252,211,77,0.35)",
              }}
            >
              2026
            </span>
          </div>

          <div
            style={{
              fontFamily: 'Georgia, "Times New Roman", serif',
              fontStyle: "italic",
              fontSize: 44,
              color: "rgba(248, 250, 252, 0.9)",
              opacity: interpolate(sec, [1.05, 1.65], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
            }}
          >
            {COPY.hookSub}
          </div>
        </div>
        {watermark}
      </AbsoluteFill>
    );
  }

  /* ---------------------------------------------------------------------- */
  /* SCENE 2: Build in Public (4.0 – 9.2s)                                  */
  /* ---------------------------------------------------------------------- */
  if (sec < 9.2) {
    const lf = Math.round((sec - 4.0) * fps);
    const fadeIn = interpolate(sec, [4.0, 4.45], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    const fadeOut = interpolate(sec, [8.75, 9.2], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

    const nodes = [
      { label: "First User", ts: 4.8, x: 380, y: 380, color: CYAN },
      { label: "Warm DM", ts: 5.5, x: 1540, y: 380, color: GOLD },
      { label: "Seed Backer", ts: 6.2, x: 380, y: 690, color: "#34D399" },
      { label: "Launch Day", ts: 6.9, x: 1540, y: 690, color: PINK },
    ];

    return (
      <AbsoluteFill style={{ backgroundColor: "#000000", opacity: Math.min(fadeIn, fadeOut) }}>
        <Audio src={staticFile("audio/x_2026_recap_music.wav")} />
        {progressBar}
        {ambientBg}

        {/* Top section label */}
        <div style={{ position: "absolute", top: 72, left: 0, right: 0, textAlign: "center" }}>
          <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 18, fontWeight: 800, color: GOLD, letterSpacing: "0.18em" }}>
            01 · FOUNDERS &amp; BUILDERS
          </div>
          <h1 style={{ margin: "10px 0 0 0", fontFamily: 'Georgia, "Times New Roman", serif', fontSize: 64, fontWeight: 700, color: "#FFFFFF" }}>
            {COPY.bipTitle}
          </h1>
        </div>

        {/* Glowing connecting lines */}
        <svg viewBox="0 0 1920 1080" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
          {nodes.map((n, i) => {
            const p = interpolate(sec, [n.ts - 0.15, n.ts + 0.3], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            return (
              <line
                key={i}
                x1={960}
                y1={535}
                x2={960 + (n.x - 960) * p}
                y2={535 + (n.y - 535) * p}
                stroke={n.color}
                strokeWidth={4}
                strokeDasharray="10 8"
                opacity={0.75 * p}
              />
            );
          })}
        </svg>

        {/* Center post card */}
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: 535,
            transform: `translate(-50%, -50%) scale(${0.92 + spring({ frame: lf, fps, config: { damping: 14, stiffness: 130 } }) * 0.08})`,
            width: 520,
            padding: "28px 34px",
            borderRadius: 20,
            backgroundColor: "#0E1117",
            border: "2px solid rgba(255,255,255,0.2)",
            boxShadow: "0 24px 60px rgba(0,0,0,0.7)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ width: 48, height: 48, borderRadius: "50%", backgroundColor: GOLD, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 22, color: "#000000" }}>
              X
            </div>
            <div>
              <div style={{ fontSize: 22, fontWeight: 800, color: "#FFFFFF" }}>Day 14 · Building in public</div>
              <div style={{ fontSize: 16, color: "#94A3B8" }}>@a_builder · 11:42 PM</div>
            </div>
          </div>
          <div style={{ fontSize: 28, color: "#F1F5F9", fontWeight: 600, marginTop: 18, lineHeight: 1.32 }}>
            “shipped the ugly version today. 3 strangers tried it and sent real feedback.”
          </div>
        </div>

        {/* Orbiting milestone badges */}
        {nodes.map((n, i) => {
          const pop = sec >= n.ts ? spring({ frame: Math.round((sec - n.ts) * fps), fps, config: { damping: 10, stiffness: 190 } }) : 0;
          if (pop <= 0.01) return null;
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: n.x,
                top: n.y,
                transform: `translate(-50%, -50%) scale(${pop})`,
                padding: "16px 32px",
                borderRadius: 999,
                backgroundColor: "#0B0F1A",
                border: `3px solid ${n.color}`,
                color: "#FFFFFF",
                fontSize: 28,
                fontWeight: 800,
                boxShadow: `0 0 32px ${n.color}44`,
              }}
            >
              {n.label}
            </div>
          );
        })}

        <div style={{ position: "absolute", bottom: 96, left: 0, right: 0, textAlign: "center", fontFamily: 'Georgia, "Times New Roman", serif', fontStyle: "italic", fontSize: 34, color: "#CBD5E1" }}>
          {COPY.bipSub}
        </div>
        {watermark}
      </AbsoluteFill>
    );
  }

  /* ---------------------------------------------------------------------- */
  /* SCENE 3: Original Voices Won (9.2 – 14.4s)                             */
  /* ---------------------------------------------------------------------- */
  if (sec < 14.4) {
    const fadeIn = interpolate(sec, [9.2, 9.65], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    const fadeOut = interpolate(sec, [13.95, 14.4], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    const glowOrig = spring({ frame: Math.max(0, Math.round((sec - 10.0) * fps)), fps, config: { damping: 12, stiffness: 150 } });
    const bonusPop = spring({ frame: Math.max(0, Math.round((sec - 11.0) * fps)), fps, config: { damping: 12, stiffness: 160 } });

    return (
      <AbsoluteFill style={{ backgroundColor: "#000000", opacity: Math.min(fadeIn, fadeOut) }}>
        <Audio src={staticFile("audio/x_2026_recap_music.wav")} />
        {progressBar}
        {ambientBg}

        <div style={{ position: "absolute", top: 72, left: 0, right: 0, textAlign: "center" }}>
          <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 18, fontWeight: 800, color: GOLD, letterSpacing: "0.18em" }}>
            02 · CREATOR ECONOMY
          </div>
          <h1 style={{ margin: "10px 0 0 0", fontFamily: 'Georgia, "Times New Roman", serif', fontSize: 64, fontWeight: 700, color: "#FFFFFF" }}>
            {COPY.origTitle}
          </h1>
        </div>

        {/* Contrast cards: Fading copy-paste vs Shining Original */}
        <div style={{ position: "absolute", top: 300, left: 0, right: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 90 }}>
          {/* Old copy-paste card dimming out */}
          <div
            style={{
              width: 480,
              padding: "38px 42px",
              borderRadius: 20,
              backgroundColor: "#0A0C10",
              border: "2px solid #334155",
              opacity: interpolate(sec, [9.5, 10.6], [0.85, 0.28], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
              transform: "scale(0.92)",
              textAlign: "center",
            }}
          >
            <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 18, fontWeight: 800, color: "#64748B", letterSpacing: "0.12em" }}>
              OLD SYSTEM · RETIRED
            </div>
            <div style={{ fontSize: 42, fontWeight: 900, color: "#94A3B8", marginTop: 18, textDecoration: "line-through" }}>
              Reply Bait &amp; Reposts
            </div>
            <div style={{ fontSize: 22, color: "#64748B", marginTop: 12 }}>Ended Sep 7, 2026</div>
          </div>

          {/* New Original Rewards card lighting up in gold */}
          <div
            style={{
              width: 560,
              padding: "44px 48px",
              borderRadius: 22,
              backgroundColor: "#14110A",
              border: `3px solid ${GOLD}`,
              boxShadow: "0 0 70px rgba(252,211,77,0.28)",
              transform: `scale(${0.92 + glowOrig * 0.1})`,
              textAlign: "center",
            }}
          >
            <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 18, fontWeight: 900, color: GOLD, letterSpacing: "0.12em" }}>
              ORIGINAL CONTENT REWARDS
            </div>
            <div style={{ fontSize: 48, fontWeight: 900, color: "#FFFFFF", marginTop: 18 }}>
              Real Reporting &amp; Craft
            </div>
            <div style={{ fontSize: 24, color: "#FDE68A", marginTop: 14, fontWeight: 600 }}>
              Payouts shifted to original creators
            </div>
          </div>
        </div>

        {/* Highlight pill: Video Kickstart pilot */}
        {bonusPop > 0.01 ? (
          <div
            style={{
              position: "absolute",
              bottom: 186,
              left: "50%",
              transform: `translateX(-50%) scale(${bonusPop})`,
              padding: "14px 36px",
              borderRadius: 999,
              backgroundColor: "rgba(252,211,77,0.12)",
              border: `2px solid ${GOLD}`,
              color: "#FEF3C7",
              fontSize: 28,
              fontWeight: 800,
            }}
          >
            Plus: $3,000 Video Kickstart Pilot (15 vertical clips / month)
          </div>
        ) : null}

        <div style={{ position: "absolute", bottom: 96, left: 0, right: 0, textAlign: "center", fontFamily: 'Georgia, "Times New Roman", serif', fontStyle: "italic", fontSize: 32, color: "#CBD5E1" }}>
          {COPY.origSub}
        </div>
        {watermark}
      </AbsoluteFill>
    );
  }

  /* ---------------------------------------------------------------------- */
  /* SCENE 4: One Phone = A Studio (14.4 – 19.6s)                           */
  /* ---------------------------------------------------------------------- */
  if (sec < 19.6) {
    const fadeIn = interpolate(sec, [14.4, 14.85], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    const fadeOut = interpolate(sec, [19.15, 19.6], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

    const tools = [
      { name: "React with Video", desc: "add live commentary directly", ts: 15.2, color: PINK },
      { name: "Clip Sharing", desc: "shared credit & payouts", ts: 16.0, color: GOLD },
      { name: "20-Item Carousels", desc: "mix photos & videos cleanly", ts: 16.8, color: CYAN },
      { name: "Live Studio", desc: "built-in broadcast room", ts: 17.6, color: "#34D399" },
    ];

    return (
      <AbsoluteFill style={{ backgroundColor: "#000000", opacity: Math.min(fadeIn, fadeOut) }}>
        <Audio src={staticFile("audio/x_2026_recap_music.wav")} />
        {progressBar}
        {ambientBg}

        <div style={{ position: "absolute", top: 72, left: 0, right: 0, textAlign: "center" }}>
          <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 18, fontWeight: 800, color: CYAN, letterSpacing: "0.18em" }}>
            03 · VIDEO &amp; STORYTELLING
          </div>
          <h1 style={{ margin: "10px 0 0 0", fontFamily: 'Georgia, "Times New Roman", serif', fontSize: 64, fontWeight: 700, color: "#FFFFFF" }}>
            {COPY.studioTitle}
          </h1>
        </div>

        {/* 2×2 clean feature cards */}
        <div
          style={{
            position: "absolute",
            top: 290,
            left: 220,
            right: 220,
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "38px 46px",
          }}
        >
          {tools.map((tool, i) => {
            const pop = sec >= tool.ts ? spring({ frame: Math.round((sec - tool.ts) * fps), fps, config: { damping: 11, stiffness: 180 } }) : 0;
            return (
              <div
                key={i}
                style={{
                  padding: "42px 48px",
                  borderRadius: 22,
                  backgroundColor: "#0B0F19",
                  borderLeft: `8px solid ${tool.color}`,
                  borderTop: "1px solid rgba(255,255,255,0.12)",
                  borderRight: "1px solid rgba(255,255,255,0.12)",
                  borderBottom: "1px solid rgba(255,255,255,0.12)",
                  transform: `scale(${0.86 + pop * 0.14})`,
                  opacity: Math.max(0.12, pop),
                  boxShadow: "0 20px 50px rgba(0,0,0,0.55)",
                }}
              >
                <div style={{ fontSize: 40, fontWeight: 900, color: "#FFFFFF" }}>{tool.name}</div>
                <div style={{ fontSize: 26, color: "#94A3B8", marginTop: 10, fontWeight: 600 }}>{tool.desc}</div>
              </div>
            );
          })}
        </div>

        <div style={{ position: "absolute", bottom: 96, left: 0, right: 0, textAlign: "center", fontFamily: 'Georgia, "Times New Roman", serif', fontStyle: "italic", fontSize: 34, color: "#CBD5E1" }}>
          {COPY.studioSub}
        </div>
        {watermark}
      </AbsoluteFill>
    );
  }

  /* ---------------------------------------------------------------------- */
  /* SCENE 5: AI in Everyday Hands (19.6 – 24.6s)                           */
  /* ---------------------------------------------------------------------- */
  if (sec < 24.6) {
    const fadeIn = interpolate(sec, [19.6, 20.05], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    const fadeOut = interpolate(sec, [24.15, 24.6], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    const spin = frame * 0.9;
    const pills = [
      { label: "Grok Translation", x: 380, y: 420, color: CYAN },
      { label: "Grok Bot Rewards", x: 1540, y: 420, color: GOLD },
      { label: "XChat", x: 380, y: 650, color: PINK },
      { label: "X Money", x: 1540, y: 650, color: "#34D399" },
    ];

    return (
      <AbsoluteFill style={{ backgroundColor: "#000000", opacity: Math.min(fadeIn, fadeOut) }}>
        <Audio src={staticFile("audio/x_2026_recap_music.wav")} />
        {progressBar}
        {ambientBg}

        <div style={{ position: "absolute", top: 72, left: 0, right: 0, textAlign: "center" }}>
          <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 18, fontWeight: 800, color: "#34D399", letterSpacing: "0.18em" }}>
            04 · GROK &amp; ECOSYSTEM
          </div>
          <h1 style={{ margin: "10px 0 0 0", fontFamily: 'Georgia, "Times New Roman", serif', fontSize: 64, fontWeight: 700, color: "#FFFFFF" }}>
            {COPY.aiTitle}
          </h1>
        </div>

        {/* Animated floating Grok Bot character + dual orbital rings */}
        <svg viewBox="0 0 1920 1080" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
          <defs>
            <linearGradient id="grokBotShell" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1E293B" />
              <stop offset="100%" stopColor="#090D16" />
            </linearGradient>
          </defs>

          {/* Dual rotating orbital rings */}
          <circle cx={960} cy={535} r={148} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth={2} />
          <ellipse cx={960} cy={535} rx={226} ry={82} fill="none" stroke={GOLD} strokeWidth={2.8} opacity={0.62} transform={`rotate(${spin} 960 535)`} />
          <ellipse cx={960} cy={535} rx={226} ry={82} fill="none" stroke={CYAN} strokeWidth={2.6} opacity={0.58} transform={`rotate(${-spin * 0.72} 960 535)`} />

          {/* Animated floating Grok Bot avatar */}
          {(() => {
            const botBob = Math.sin(frame * 0.14) * 9;
            const blinkMod = frame % 78;
            const eyeScaleY = blinkMod >= 72 && blinkMod <= 75 ? 0.15 : 1;
            const eyeLookX = Math.sin(frame * 0.08) * 6;
            const antennaPulse = (Math.sin(frame * 0.22) + 1) * 0.5;
            return (
              <g transform={`translate(960, ${(530 + botBob).toFixed(1)})`}>
                {/* Glowing top antenna */}
                <line x1={0} y1={-76} x2={0} y2={-112} stroke="#E2E8F0" strokeWidth={5} strokeLinecap="round" />
                <circle cx={0} cy={-118} r={9 + antennaPulse * 3} fill={CYAN} opacity={0.95} />
                <circle cx={0} cy={-118} r={18 + antennaPulse * 6} fill="none" stroke={CYAN} strokeWidth={2} opacity={0.45 - antennaPulse * 0.25} />

                {/* Sleek side ear pods */}
                <rect x={-96} y={-22} width={16} height={44} rx={8} fill={GOLD} opacity={0.9} />
                <rect x={80} y={-22} width={16} height={44} rx={8} fill={GOLD} opacity={0.9} />

                {/* Bot head shell */}
                <rect x={-82} y={-76} width={164} height={134} rx={36} fill="url(#grokBotShell)" stroke="#FFFFFF" strokeWidth={4} />

                {/* Dark visor screen */}
                <rect x={-62} y={-50} width={124} height={68} rx={20} fill="#020617" stroke="rgba(56,189,248,0.45)" strokeWidth={2} />

                {/* Expressive blinking digital eyes looking gently left/right */}
                <g transform={`translate(${eyeLookX.toFixed(1)}, -16) scale(1, ${eyeScaleY})`}>
                  <circle cx={-26} cy={0} r={12} fill={CYAN} />
                  <circle cx={26} cy={0} r={12} fill={CYAN} />
                  <circle cx={-22} cy={-4} r={3.5} fill="#FFFFFF" />
                  <circle cx={30} cy={-4} r={3.5} fill="#FFFFFF" />
                </g>

                {/* Crisp diagonal Grok slash chest badge */}
                <line x1={-28} y1={42} x2={28} y2={24} stroke={GOLD} strokeWidth={5} strokeLinecap="round" opacity={0.95} />

                {/* Label underneath bot head */}
                <text
                  x={0}
                  y={96}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize={30}
                  fontWeight={900}
                  letterSpacing="0.06em"
                  fontFamily="ui-sans-serif, system-ui, sans-serif"
                >
                  GROK BOT
                </text>
              </g>
            );
          })()}
        </svg>

        {pills.map((p, i) => {
          const pop = spring({ frame: Math.max(0, Math.round((sec - (20.1 + i * 0.35)) * fps)), fps, config: { damping: 11, stiffness: 170 } });
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: p.x,
                top: p.y,
                transform: `translate(-50%, -50%) scale(${pop})`,
                padding: "20px 38px",
                borderRadius: 999,
                backgroundColor: "#0B0F1A",
                border: `3px solid ${p.color}`,
                color: "#FFFFFF",
                fontSize: 32,
                fontWeight: 800,
                boxShadow: `0 0 36px ${p.color}33`,
              }}
            >
              {p.label}
            </div>
          );
        })}

        <div style={{ position: "absolute", bottom: 96, left: 0, right: 0, textAlign: "center", fontFamily: 'Georgia, "Times New Roman", serif', fontStyle: "italic", fontSize: 34, color: "#CBD5E1" }}>
          {COPY.aiSub}
        </div>
        {watermark}
      </AbsoluteFill>
    );
  }

  /* ---------------------------------------------------------------------- */
  /* SCENE 6: Human Closing Heart & 2027 (24.6 – 30.0s)                     */
  /* ---------------------------------------------------------------------- */
  const finSec = sec - 24.6;
  const heartPop = spring({ frame: Math.max(0, Math.round((finSec - 0.55) * fps)), fps, config: { damping: 9, stiffness: 180 } });
  const textFade = interpolate(finSec, [0.9, 1.7], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const ripple = interpolate(finSec, [0.55, 1.65], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ backgroundColor: "#000000", alignItems: "center", justifyContent: "center" }}>
      <Audio src={staticFile("audio/x_2026_recap_music.wav")} />
      {progressBar}
      {ambientBg}

      <svg viewBox="0 0 1920 1080" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
        <defs>
          <filter id="xrPinkGlow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="18" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <g transform={`translate(960, 415) scale(${0.7 + heartPop * 0.72})`}>
          {ripple > 0 && ripple < 1 ? (
            <circle cx={0} cy={-4} r={68 + ripple * 220} fill="none" stroke={GOLD} strokeWidth={5 * (1 - ripple)} opacity={1 - ripple} />
          ) : null}
          <path d={HEART_PATH} fill={PINK} filter="url(#xrPinkGlow)" />
        </g>
      </svg>

      <div
        style={{
          position: "absolute",
          top: 565,
          left: 0,
          right: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 18,
          opacity: textFade,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <XMark size={78} color="#FFFFFF" />
          <span style={{ fontFamily: 'Georgia, "Times New Roman", serif', fontSize: 108, fontWeight: 700, color: GOLD, letterSpacing: "0.04em" }}>
            2027
          </span>
        </div>
        <div style={{ fontFamily: 'Georgia, "Times New Roman", serif', fontStyle: "italic", fontSize: 40, color: "#F8FAFC" }}>
          {COPY.closeLine}
        </div>
      </div>
      {watermark}
    </AbsoluteFill>
  );
};
