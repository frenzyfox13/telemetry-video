/**
 * src/templates/NewYearLikeCompareHUD.tsx
 * =======================================
 * Side-by-side `2026` vs `2027` "like animation" comparison
 * (`1920×1080` landscape, **10.0s**, 30fps, 300 frames, synced stereo SFX).
 *
 * Left  (`2026`): Classic flat rainbow confetti dots & stars pulsing around a
 *                 simple pink heart — same nostalgic loop every beat.
 * Right (`2027`): **4 different dazzling animations across the 10 seconds:**
 *   - 0.0–2.5s: Burst 1 — Sculpted pearl/diamond `27` → glowing gradient heart + shockwave
 *   - 2.5–5.0s: Burst 2 — Spinning aurora orbit spiral → luminous 8-ray starburst
 *   - 5.0–7.5s: Burst 3 — Rising champagne fizz bubbles & floating mini-hearts
 *   - 7.5–10.0s: Burst 4 — Twin fireworks behind the gleaming crystal `27` finale
 */

import React from "react";
import { AbsoluteFill, Audio, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Watermark } from "../components/Watermark";

const LABELS = {
  left: "2026",
  right: "2027",
  handle: "X @mujebolnedo",
};

const HEART_PATH =
  "M 0 58 C -8 50, -68 10, -68 -24 C -68 -50, -48 -68, -24 -68 C -10 -68, -3 -60, 0 -52 C 3 -60, 10 -68, 24 -68 C 48 -68, 68 -50, 68 -24 C 68 10, 8 50, 0 58 Z";

const pseudo = (seed: number) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
};

const star5Path = (rOut: number, rIn: number) => {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const r = i % 2 === 0 ? rOut : rIn;
    pts.push(`${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`);
  }
  return `M ${pts.join(" L ")} Z`;
};

const sparkle4Path = (r: number) => {
  const c = r * 0.24;
  return `M 0 ${-r} Q ${c} ${-c} ${r} 0 Q ${c} ${c} 0 ${r} Q ${-c} ${c} ${-r} 0 Q ${-c} ${-c} 0 ${-r} Z`;
};

/* Left 2026 flat rainbow confetti cluster */
const OLD_COLORS = ["#22D3EE", "#A3E635", "#FACC15", "#FB7185", "#F472B6", "#38BDF8"];
const OLD_DOTS = Array.from({ length: 48 }, (_, i) => {
  const angle = pseudo(i * 4.3) * Math.PI * 2;
  const dist = 28 + Math.sqrt(pseudo(i * 7.9)) * 165;
  return {
    x: Math.cos(angle) * dist,
    y: Math.sin(angle) * dist,
    r: 7 + pseudo(i * 5.7) * 11,
    isStar: i % 3 === 0,
    color: OLD_COLORS[i % OLD_COLORS.length],
    rot: pseudo(i * 11.3) * 360,
  };
});

/* Right 2027 sculpted crystal monogram "27" */
const CRYSTAL_27 = [
  { x: -145, y: -88, r: 22, kind: "bead" },
  { x: -102, y: -116, r: 19, kind: "diamond" },
  { x: -58, y: -116, r: 21, kind: "bead" },
  { x: -24, y: -86, r: 20, kind: "diamond" },
  { x: -20, y: -42, r: 21, kind: "bead" },
  { x: -48, y: -2, r: 26, kind: "sparkle" },
  { x: -86, y: 36, r: 20, kind: "bead" },
  { x: -120, y: 74, r: 25, kind: "sparkle" },
  { x: -148, y: 112, r: 21, kind: "bead" },
  { x: -104, y: 114, r: 19, kind: "diamond" },
  { x: -58, y: 114, r: 21, kind: "bead" },
  { x: -18, y: 114, r: 18, kind: "diamond" },
  { x: 46, y: -114, r: 21, kind: "bead" },
  { x: 92, y: -114, r: 19, kind: "diamond" },
  { x: 138, y: -114, r: 22, kind: "bead" },
  { x: 178, y: -108, r: 24, kind: "sparkle" },
  { x: 158, y: -64, r: 20, kind: "bead" },
  { x: 134, y: -20, r: 23, kind: "sparkle" },
  { x: 108, y: 24, r: 20, kind: "bead" },
  { x: 84, y: 68, r: 21, kind: "diamond" },
  { x: 64, y: 110, r: 22, kind: "bead" },
];

/* Rising bubbles for Burst 3 */
const BUBBLES = Array.from({ length: 24 }, (_, i) => ({
  x: -200 + pseudo(i * 6.1) * 400,
  startY: 160 + pseudo(i * 3.7) * 140,
  speed: 140 + pseudo(i * 8.9) * 160,
  r: 8 + pseudo(i * 4.9) * 18,
  color: i % 3 === 0 ? "#FDE68A" : i % 3 === 1 ? "#7DD3FC" : "#F9A8D4",
  isHeart: i % 5 === 0,
}));

/* Firework burst for Burst 4 */
const MiniFirework: React.FC<{ cx: number; cy: number; progress: number; c1: string; c2: string }> = ({
  cx,
  cy,
  progress,
  c1,
  c2,
}) => {
  if (progress <= 0 || progress >= 1) return null;
  const r = 18 + (1 - Math.pow(1 - progress, 2.5)) * 155;
  const op = progress < 0.2 ? progress / 0.2 : 1 - (progress - 0.2) / 0.8;
  return (
    <g transform={`translate(${cx}, ${cy})`} opacity={op}>
      {Array.from({ length: 18 }, (_, i) => {
        const a = (i / 18) * Math.PI * 2;
        return (
          <g key={i}>
            <line
              x1={Math.cos(a) * r * 0.45}
              y1={Math.sin(a) * r * 0.45}
              x2={Math.cos(a) * r}
              y2={Math.sin(a) * r}
              stroke={i % 2 === 0 ? c1 : c2}
              strokeWidth={3.5}
              strokeLinecap="round"
            />
            <circle cx={Math.cos(a) * r} cy={Math.sin(a) * r} r={3.5} fill="#FFFFFF" />
          </g>
        );
      })}
    </g>
  );
};

export const NewYearLikeCompareHUD: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / Math.max(1, fps);

  // Left 2026 repeats the exact same nostalgic pulse every 2.5s
  const leftPhase = (sec % 2.5) / 2.5;
  const leftHeartOpen = interpolate(leftPhase, [0.0, 0.28, 0.42, 0.78, 1.0], [0, 0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Determine active right-side animation (4 totally different looks!)
  const beatIdx = sec < 2.5 ? 0 : sec < 5.0 ? 1 : sec < 7.5 ? 2 : 3;
  const localSec = sec - beatIdx * 2.5;
  const localF = Math.round(localSec * fps);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#000000",
        overflow: "hidden",
        fontFamily: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
      }}
    >
      <Audio src={staticFile("audio/like_compare_10s_sfx.wav")} />

      {/* Crisp thin vertical center line */}
      <div style={{ position: "absolute", left: "50%", top: 76, bottom: 76, width: 1.5, backgroundColor: "rgba(255,255,255,0.12)" }} />

      {/* Year headers */}
      <div style={{ position: "absolute", top: 72, left: 0, right: 0, display: "flex", pointerEvents: "none" }}>
        <div style={{ width: "50%", textAlign: "center", fontSize: 64, fontWeight: 900, color: "#FFFFFF", letterSpacing: "0.04em" }}>
          {LABELS.left}
        </div>
        <div
          style={{
            width: "50%",
            textAlign: "center",
            fontSize: 64,
            fontWeight: 900,
            background: "linear-gradient(90deg, #FDE68A, #F9A8D4, #7DD3FC)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            letterSpacing: "0.04em",
          }}
        >
          {LABELS.right}
        </div>
      </div>

      {/* Main SVG stage */}
      <svg viewBox="0 0 1920 1080" style={{ width: "100%", height: "100%", display: "block" }}>
        <defs>
          <radialGradient id="lcPearl" cx="35%" cy="30%" r="68%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="42%" stopColor="#FDE68A" />
            <stop offset="82%" stopColor="#F472B6" />
            <stop offset="100%" stopColor="#9D174D" />
          </radialGradient>
          <radialGradient id="lcDiamond" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="45%" stopColor="#BAE6FD" />
            <stop offset="88%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#0369A1" />
          </radialGradient>
          <linearGradient id="lcNewHeart" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FB7185" />
            <stop offset="52%" stopColor="#EC4899" />
            <stop offset="100%" stopColor="#A855F7" />
          </linearGradient>
          <linearGradient id="lcAurora" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#34D399" />
            <stop offset="50%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#FDE68A" />
          </linearGradient>
          <filter id="lcGlow" x="-45%" y="-45%" width="190%" height="190%">
            <feGaussianBlur stdDeviation="16" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* ---------------------------------------------------------------- */}
        {/* LEFT: 2026 — Same simple flat confetti loop every 2.5s           */}
        {/* ---------------------------------------------------------------- */}
        <g transform="translate(480, 565)">
          {OLD_DOTS.map((d, i) => {
            const contract = 1 - leftHeartOpen * 0.62;
            const px = d.x * contract + Math.sin(frame * 0.05 + i) * 7;
            const py = d.y * contract + Math.cos(frame * 0.05 + i) * 7;
            const op = 1 - leftHeartOpen * 0.52;
            return d.isStar ? (
              <path key={i} d={star5Path(d.r * 1.45, d.r * 0.62)} fill={d.color} opacity={op} transform={`translate(${px.toFixed(1)}, ${py.toFixed(1)}) rotate(${d.rot + frame * 0.5})`} />
            ) : (
              <circle key={i} cx={px} cy={py} r={d.r} fill={d.color} opacity={op} />
            );
          })}
          <path d={HEART_PATH} fill="#EC4899" opacity={leftHeartOpen} transform={`scale(${(0.75 + leftHeartOpen * 0.72).toFixed(3)})`} />
        </g>

        {/* ---------------------------------------------------------------- */}
        {/* RIGHT: 2027 — 4 completely different animations                  */}
        {/* ---------------------------------------------------------------- */}
        <g transform="translate(1440, 565)">
          {/* BURST 1 (0–2.5s): Crystal 27 -> Pink-Violet Heart + Shockwave */}
          {beatIdx === 0 ? (() => {
            const open = interpolate(localSec, [0.55, 1.0, 1.9, 2.4], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            const ring = interpolate(localSec, [0.8, 1.75], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            return (
              <g>
                {ring > 0 && ring < 1 ? <circle cx={0} cy={-4} r={80 + ring * 240} fill="none" stroke="url(#lcNewHeart)" strokeWidth={6 * (1 - ring)} opacity={1 - ring} /> : null}
                <path d={HEART_PATH} fill="url(#lcNewHeart)" filter="url(#lcGlow)" opacity={open} transform={`scale(${(0.7 + open * 0.9).toFixed(3)})`} />
                {CRYSTAL_27.map((item, i) => {
                  const ang = Math.atan2(item.y, item.x);
                  const bx = item.x + Math.cos(ang) * open * 125;
                  const by = item.y + Math.sin(ang) * open * 125;
                  const fill = i % 2 === 0 ? "url(#lcPearl)" : "url(#lcDiamond)";
                  return item.kind === "sparkle" ? (
                    <path key={i} d={sparkle4Path(item.r * 1.15)} fill={fill} filter="url(#lcGlow)" transform={`translate(${bx.toFixed(1)}, ${by.toFixed(1)}) rotate(${frame * 0.7})`} />
                  ) : item.kind === "diamond" ? (
                    <rect key={i} x={-item.r * 0.7} y={-item.r * 0.7} width={item.r * 1.4} height={item.r * 1.4} rx={4} fill={fill} transform={`translate(${bx.toFixed(1)}, ${by.toFixed(1)}) rotate(45)`} />
                  ) : (
                    <circle key={i} cx={bx} cy={by} r={item.r} fill={fill} />
                  );
                })}
              </g>
            );
          })() : null}

          {/* BURST 2 (2.5–5.0s): Spinning Aurora Orbit Spiral + Starburst */}
          {beatIdx === 1 ? (() => {
            const pop = spring({ frame: Math.max(0, localF - 18), fps, config: { damping: 10, stiffness: 180 } });
            const spin = localSec * 140;
            return (
              <g>
                {/* Dual glowing spinning aurora ellipses */}
                <ellipse cx={0} cy={0} rx={220} ry={78} fill="none" stroke="url(#lcAurora)" strokeWidth={5} opacity={0.78} transform={`rotate(${spin})`} />
                <ellipse cx={0} cy={0} rx={220} ry={78} fill="none" stroke="#F472B6" strokeWidth={4} opacity={0.72} transform={`rotate(${-spin * 0.85})`} />

                {/* Orbiting jewel dots */}
                {Array.from({ length: 12 }, (_, i) => {
                  const a = (i / 12) * Math.PI * 2 + localSec * 2.2;
                  const rx = Math.cos(a) * 195;
                  const ry = Math.sin(a) * 195;
                  return (
                    <path
                      key={i}
                      d={sparkle4Path(i % 2 === 0 ? 22 : 14)}
                      fill={i % 2 === 0 ? "#FDE68A" : "#7DD3FC"}
                      filter="url(#lcGlow)"
                      transform={`translate(${rx.toFixed(1)}, ${ry.toFixed(1)})`}
                    />
                  );
                })}

                {/* Radiant central aurora star */}
                <path
                  d={sparkle4Path(122)}
                  fill="url(#lcAurora)"
                  filter="url(#lcGlow)"
                  transform={`scale(${(0.5 + pop * 0.65).toFixed(3)}) rotate(${localSec * 45})`}
                />
                <path d={sparkle4Path(62)} fill="#FFFFFF" transform={`scale(${(0.4 + pop * 0.7).toFixed(3)})`} />
              </g>
            );
          })() : null}

          {/* BURST 3 (5.0–7.5s): Champagne Fizz Bubbles & Floating Mini-Hearts */}
          {beatIdx === 2 ? (() => {
            const pulse = 1 + Math.sin(localSec * 7.5) * 0.08;
            return (
              <g>
                {BUBBLES.map((b, i) => {
                  const by = b.startY - Math.max(0, localSec - 0.15) * b.speed;
                  const sway = Math.sin(localSec * 3.5 + i) * 18;
                  const op = interpolate(by, [-280, -180, 120, 260], [0, 0.92, 0.9, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
                  return b.isHeart ? (
                    <path key={i} d={HEART_PATH} fill={b.color} opacity={op} transform={`translate(${(b.x + sway).toFixed(1)}, ${by.toFixed(1)}) scale(${(b.r / 60).toFixed(3)})`} />
                  ) : (
                    <circle key={i} cx={b.x + sway} cy={by} r={b.r} fill={b.color} opacity={op * 0.8} stroke="#FFFFFF" strokeWidth={2} />
                  );
                })}

                {/* Glowing neon heart pulsing cleanly in center */}
                <path d={HEART_PATH} fill="url(#lcNewHeart)" filter="url(#lcGlow)" transform={`scale(${(1.42 * pulse).toFixed(3)})`} />
              </g>
            );
          })() : null}

          {/* BURST 4 (7.5–10.0s): Twin Fireworks + Gleaming Crystal 27 Finale */}
          {beatIdx === 3 ? (() => {
            const fw1 = (localSec - 0.55) / 1.45;
            const fw2 = (localSec - 0.85) / 1.45;
            const pop = spring({ frame: Math.max(0, localF - 10), fps, config: { damping: 12, stiffness: 150 } });
            return (
              <g>
                <MiniFirework cx={-185} cy={-165} progress={fw1} c1="#FDE68A" c2="#EC4899" />
                <MiniFirework cx={195} cy={-145} progress={fw2} c1="#7DD3FC" c2="#FDE68A" />
                <g transform={`scale(${(0.82 + pop * 0.28).toFixed(3)})`}>
                  {CRYSTAL_27.map((item, i) => {
                    const fill = i % 2 === 0 ? "url(#lcPearl)" : "url(#lcDiamond)";
                    return item.kind === "sparkle" ? (
                      <path key={i} d={sparkle4Path(item.r * 1.18)} fill={fill} filter="url(#lcGlow)" transform={`translate(${item.x}, ${item.y}) rotate(${frame * 0.9})`} />
                    ) : item.kind === "diamond" ? (
                      <rect key={i} x={-item.r * 0.72} y={-item.r * 0.72} width={item.r * 1.44} height={item.r * 1.44} rx={4} fill={fill} transform={`translate(${item.x}, ${item.y}) rotate(45)`} />
                    ) : (
                      <circle key={i} cx={item.x} cy={item.y} r={item.r} fill={fill} />
                    );
                  })}
                </g>
              </g>
            );
          })() : null}
        </g>
      </svg>

      {/* Quiet bottom creator handle */}
      <Watermark
        label={LABELS.handle}
        variant="dark"
        style={{
          position: "absolute",
          bottom: 26,
          right: 40,
          fontSize: 17,
          fontWeight: 700,
          color: "rgba(248, 250, 252, 0.55)",
          letterSpacing: "0.06em",
        }}
      />
    </AbsoluteFill>
  );
};
