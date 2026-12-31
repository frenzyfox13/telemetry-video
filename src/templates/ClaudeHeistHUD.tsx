/**
 * src/templates/ClaudeHeistHUD.tsx
 * ================================
 * Photorealistic 2am CCTV parody heist (`1920×1080` landscape, **25.0s**,
 * 30fps, 750 frames) with custom stereo foley SFX (`claude_heist_25s_sfx.wav`).
 *
 * Visual trick:
 *   - Uses ONE photorealistic locked-camera server hall photo
 *     (`public/assets/datacenter_cctv.jpg`) so lighting, concrete, reflections,
 *     and server racks look completely real.
 *   - Layers perspective-matched `Google` wall signage, a live animated OLED
 *     monitor on the front-right rack, a swinging doorway opening, 3D-extruded
 *     orange blocky Claude mascots with floor contact shadows, a rolling yellow
 *     hard-drive cart, a live curving cable with pulsing data packets, a tiny
 *     escaping blue Gemini star mascot, and authentic CCTV camera chrome
 *     (`REC · CAM 07`, ticking clock, deadpan `PERSONS: 0`).
 *
 * Where to customize:
 *   - Adjust `CAM_LABEL`, `HALL_LABEL`, or `WATERMARK` inside `CFG` below.
 *   - Re-time `sfx` in `analyze/make_heist_sfx.py` if you shift any story beats.
 */

import React from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Watermark } from "../components/Watermark";

const CFG = {
  camLabel: "CAM 07",
  hallLabel: "DATA HALL / B",
  disclaimer: "PARODY · FOR ENTERTAINMENT ONLY",
  handle: "X @mujebolnedo",
};

/* Crisp 3D-extruded orange blocky Claude mascot with animated walking legs & floor shadow */
const ClaudeBot: React.FC<{
  x: number;
  y: number;
  scale?: number;
  walking?: boolean;
  frame: number;
  phase?: number;
  facingLeft?: boolean;
  panic?: boolean;
  alert?: boolean;
}> = ({ x, y, scale = 1, walking = false, frame, phase = 0, facingLeft = false, panic = false, alert = false }) => {
  const walkSpeed = panic ? 0.65 : 0.36;
  const step = walking ? Math.sin(frame * walkSpeed + phase) : 0;
  const bob = walking ? Math.abs(Math.cos(frame * walkSpeed + phase)) * (panic ? -12 : -7) : Math.sin(frame * 0.08 + phase) * 2;
  const legA = step * 11;
  const legB = -step * 11;
  const dir = facingLeft ? -1 : 1;

  return (
    <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${scale.toFixed(3)})`}>
      {/* Soft realistic floor contact shadow */}
      <ellipse cx={0} cy={14} rx={58} ry={15} fill="rgba(0, 0, 0, 0.45)" />

      {/* Subtle upside-down glossy concrete floor reflection */}
      <g transform="translate(0, 26) scale(1, -0.34)" opacity={0.18}>
        <rect x={-46} y={-88} width={92} height={64} rx={4} fill="#E2704A" />
      </g>

      {/* Main animated body */}
      <g transform={`translate(0, ${bob.toFixed(1)}) scale(${dir}, 1)`}>
        {/* Animated blocky legs */}
        <rect x={-34} y={-18 + legA * 0.4} width={15} height={28} fill="#B84B2A" rx={2} />
        <rect x={-14} y={-18 + legB * 0.4} width={15} height={28} fill="#C95936" rx={2} />
        <rect x={10} y={-18 + legA * 0.4} width={15} height={28} fill="#B84B2A" rx={2} />
        <rect x={28} y={-18 + legB * 0.4} width={15} height={28} fill="#D96B43" rx={2} />

        {/* Back side arms */}
        <rect x={-64} y={-58} width={22} height={18} fill="#B84B2A" rx={2} />

        {/* 3D extruded left depth face */}
        <polygon points="-50,-84 -32,-98 -32,-34 -50,-20" fill="#B54A28" />
        {/* 3D extruded top beveled face (catches overhead fluorescent light!) */}
        <polygon points="-50,-84 -32,-98 54,-98 36,-84" fill="#F2946F" />
        {/* Front main orange body face */}
        <rect x={-50} y={-84} width={86} height={64} rx={3} fill="#D96B43" />

        {/* Front right outstretched arm */}
        <rect x={34} y={-58} width={20} height={18} fill="#E67D56" rx={2} />

        {/* Pixel eyes (wider & jittery during panic!) */}
        <rect x={-26} y={-68} width={11} height={panic ? 18 : 13} rx={1.5} fill="#161412" />
        <rect x={8} y={-68} width={11} height={panic ? 18 : 13} rx={1.5} fill="#161412" />
        {/* Tiny studio catchlight in eyes */}
        <rect x={-24} y={-66} width={3.5} height={3.5} fill="rgba(255,255,255,0.45)" />
        <rect x={10} y={-66} width={3.5} height={3.5} fill="rgba(255,255,255,0.45)" />
      </g>

      {/* Lookout startled yellow exclamation mark (!) */}
      {alert ? (
        <g transform={`translate(0, ${(-148 + Math.sin(frame * 0.6) * 6).toFixed(1)})`}>
          <rect x={-8} y={-36} width={16} height={42} rx={4} fill="#FACC15" stroke="#000000" strokeWidth={2.5} />
          <circle cx={0} cy={22} r={8} fill="#FACC15" stroke="#000000" strokeWidth={2.5} />
        </g>
      ) : null}
    </g>
  );
};

/* Cute escaping blue Gemini 4-point star mascot with tiny scurrying legs */
const GeminiStarBot: React.FC<{ x: number; y: number; scale?: number; frame: number }> = ({ x, y, scale = 1, frame }) => {
  const step = Math.sin(frame * 0.72);
  const hop = Math.abs(Math.cos(frame * 0.72)) * -14;
  return (
    <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${scale.toFixed(3)})`}>
      <ellipse cx={0} cy={14} rx={34} ry={10} fill="rgba(56, 189, 248, 0.35)" />
      <g transform={`translate(0, ${hop.toFixed(1)})`}>
        {/* Tiny scrambling legs */}
        <line x1={-12} y1={-12} x2={-18 + step * 10} y2={12} stroke="#38BDF8" strokeWidth={5} strokeLinecap="round" />
        <line x1={12} y1={-12} x2={18 - step * 10} y2={12} stroke="#38BDF8" strokeWidth={5} strokeLinecap="round" />
        {/* Glowing 4-point Gemini star */}
        <path
          d="M 0 -92 Q 12 -52 52 -42 Q 12 -32 0 8 Q -12 -32 -52 -42 Q -12 -52 0 -92 Z"
          fill="#7DD3FC"
          stroke="#FFFFFF"
          strokeWidth={2.5}
          style={{ filter: "drop-shadow(0 0 18px rgba(56,189,248,0.85))" }}
        />
        {/* Cute worried eyes */}
        <circle cx={-11} cy={-44} r={4.5} fill="#082F49" />
        <circle cx={11} cy={-44} r={4.5} fill="#082F49" />
      </g>
    </g>
  );
};

/* Rolling yellow heist cart with heavy metal server hard-drive box */
const HeistCart: React.FC<{ x: number; y: number; scale?: number; glowing?: boolean }> = ({ x, y, scale = 1, glowing = false }) => (
  <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${scale.toFixed(3)})`}>
    <ellipse cx={0} cy={18} rx={78} ry={16} fill="rgba(0,0,0,0.48)" />
    {/* Wheels */}
    <circle cx={-48} cy={6} r={13} fill="#1E293B" stroke="#64748B" strokeWidth={3} />
    <circle cx={48} cy={6} r={13} fill="#1E293B" stroke="#64748B" strokeWidth={3} />
    {/* Yellow flatbed tray */}
    <rect x={-72} y={-14} width={144} height={16} rx={3} fill="#EAB308" stroke="#713F12" strokeWidth={2} />
    {/* Heavy dark hard-drive case */}
    <rect x={-56} y={-68} width={112} height={54} rx={6} fill="#1E293B" stroke="#475569" strokeWidth={3} />
    <rect x={-44} y={-56} width={88} height={30} rx={3} fill="#0F172A" />
    {/* Status LEDs */}
    <circle cx={-28} cy={-41} r={5} fill={glowing ? "#22C55E" : "#38BDF8"} />
    <rect x={-12} y={-44} width={44} height={6} rx={2} fill={glowing ? "#4ADE80" : "#64748B"} />
    {/* Metal push handle */}
    <path d="M -72 -14 L -84 -76 L -62 -76" fill="none" stroke="#94A3B8" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
  </g>
);

export const ClaudeHeistHUD: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / Math.max(1, fps);

  // Ticking realistic 2am CCTV clock: 02:17:00.00 -> 02:17:25.00
  const secInt = Math.floor(sec);
  const centi = Math.floor((sec - secInt) * 100);
  const clockStr = `02:17:${String(secInt).padStart(2, "0")}.${String(centi).padStart(2, "0")}`;
  const recBlink = Math.floor(frame / 15) % 2 === 0;

  // Steel door opening (1.3s -> 2.1s) and slamming shut (22.9s -> 23.35s)
  const doorOpen =
    sec < 22.9
      ? interpolate(sec, [1.3, 2.05], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) })
      : interpolate(sec, [22.9, 23.3], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.in(Easing.cubic) });

  // Copy progress (7.6s -> 15.0s)
  const hydrogenPct = Math.round(interpolate(sec, [7.6, 13.8], [0, 100], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  const carbonPct = Math.round(interpolate(sec, [8.4, 15.0], [0, 100], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  const copyStarted = sec >= 7.5;
  const copyDone = sec >= 15.0;

  // Story phase helpers
  const inPanic = sec >= 16.2;
  const exitT = interpolate(sec, [18.1, 22.6], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.in(Easing.quad) });

  // --- BOT 1: Lookout near the door ---
  const b1Enter = interpolate(sec, [2.0, 3.8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const b1X = sec < 18.1 ? interpolate(b1Enter, [0, 1], [350, 560]) : interpolate(exitT, [0, 0.45], [560, 330], { extrapolateRight: "clamp" });
  const b1Y = sec < 18.1 ? interpolate(b1Enter, [0, 1], [670, 745]) : interpolate(exitT, [0, 0.45], [745, 670], { extrapolateRight: "clamp" });
  const b1Visible = sec >= 1.9 && sec < 20.6;

  // --- CART & BOT 2 (Pusher) ---
  const cartIn = interpolate(sec, [3.2, 6.2], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const cartX = sec < 18.1 ? interpolate(cartIn, [0, 1], [355, 960]) : interpolate(exitT, [0, 0.72], [960, 355], { extrapolateRight: "clamp" });
  const cartY = sec < 18.1 ? interpolate(cartIn, [0, 1], [685, 795]) : interpolate(exitT, [0, 0.72], [795, 685], { extrapolateRight: "clamp" });
  const cartVisible = sec >= 3.2 && sec < 21.6;

  const b2X = cartX - 118;
  const b2Y = cartY - 12;

  // --- BOT 3 (Tower Base standing cleanly on concrete floor near the rack) ---
  const b3In = interpolate(sec, [2.5, 5.6], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const b3X = sec < 18.1 ? interpolate(b3In, [0, 1], [355, 1345]) : interpolate(exitT, [0, 0.85], [1345, 345], { extrapolateRight: "clamp" });
  const b3Y = sec < 18.1 ? interpolate(b3In, [0, 1], [680, 845]) : interpolate(exitT, [0, 0.85], [845, 680], { extrapolateRight: "clamp" });
  const b3Visible = sec >= 2.5 && sec < 22.2;

  // --- BOT 4 (Climbs onto Bot 3's shoulders to plug into the high OLED screen!) ---
  const b4In = interpolate(sec, [3.9, 6.3], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const b4Climb = interpolate(sec, [6.3, 7.1], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  const b4Drop = interpolate(sec, [17.4, 17.9], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.in(Easing.cubic) });
  const b4BaseX = sec < 18.1 ? interpolate(b4In, [0, 1], [355, 1345]) : interpolate(exitT, [0, 0.92], [1345, 345], { extrapolateRight: "clamp" });
  const b4BaseY = sec < 18.1 ? interpolate(b4In, [0, 1], [680, 845]) - (b4Climb - b4Drop) * 102 : interpolate(exitT, [0, 0.92], [845, 680], { extrapolateRight: "clamp" });
  const b4Visible = sec >= 3.9 && sec < 22.5;

  // --- Escaping blue Gemini star mascot (pops out at 16.5s and chases them out!) ---
  const starPop = interpolate(sec, [16.5, 17.3], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.back(1.8)) });
  const starRun = interpolate(sec, [18.0, 22.8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.in(Easing.quad) });
  const starX = sec < 18.0 ? interpolate(starPop, [0, 1], [1615, 1345]) : interpolate(starRun, [0, 1], [1345, 360]);
  const starY = sec < 18.0 ? interpolate(starPop, [0, 1], [440, 835]) : interpolate(starRun, [0, 1], [835, 680]);
  const starVisible = sec >= 16.5 && sec < 22.95;

  // Cable visible while plugged in (7.1s -> 17.3s)
  const cableConnected = sec >= 7.1 && sec < 17.3;

  // Brief camera jolt when steel door slams at 23.2s
  const shakeX = sec >= 23.2 && sec <= 23.5 ? Math.sin(frame * 2.2) * 8 * (1 - (sec - 23.2) / 0.3) : 0;

  return (
    <AbsoluteFill style={{ backgroundColor: "#05070B", overflow: "hidden" }}>
      <Audio src={staticFile("audio/claude_heist_25s_sfx.wav")} />

      {/* Camera world container (gives crisp slam shake at the end) */}
      <div style={{ position: "absolute", inset: 0, transform: `translateX(${shakeX.toFixed(1)}px)` }}>
        {/* 1. Photorealistic 2am CCTV Server Hall Plate */}
        <Img
          src={staticFile("assets/datacenter_cctv.jpg")}
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />

        {/* Subtle authentic Google wall signage painted on left concrete curve */}
        <div
          style={{
            position: "absolute",
            left: 118,
            top: 96,
            transform: "perspective(520px) rotateY(22deg) skewY(-4deg)",
            fontSize: 64,
            fontWeight: 800,
            letterSpacing: "-0.04em",
            textShadow: "0 4px 14px rgba(0,0,0,0.45)",
            opacity: 0.9,
            userSelect: "none",
          }}
        >
          <span style={{ color: "#4285F4" }}>G</span>
          <span style={{ color: "#EA4335" }}>o</span>
          <span style={{ color: "#FBBC05" }}>o</span>
          <span style={{ color: "#4285F4" }}>g</span>
          <span style={{ color: "#34A853" }}>l</span>
          <span style={{ color: "#EA4335" }}>e</span>
        </div>

        {/* Clean recessed hallway opening clipped to exact 4 corners of the steel door frame */}
        <svg viewBox="0 0 1920 1080" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", opacity: doorOpen }}>
          <defs>
            <linearGradient id="openHallGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#05080D" />
              <stop offset="65%" stopColor="#141E2B" />
              <stop offset="100%" stopColor="#26364A" />
            </linearGradient>
          </defs>
          <polygon points="274,198 424,186 456,666 310,702" fill="url(#openHallGrad)" />
          <line x1="424" y1="186" x2="456" y2="666" stroke="rgba(255,255,255,0.22)" strokeWidth="3" />
        </svg>

        {/* 2. Live OLED Status Screen mapped flush onto the front-right server bezel */}
        <div
          style={{
            position: "absolute",
            left: 1516,
            top: 306,
            width: 238,
            height: 172,
            transform: "perspective(640px) rotateY(-18deg) skewY(-8deg)",
            backgroundColor: copyDone ? "#052014" : "#060B16",
            border: `2px solid ${copyDone ? "#22C55E" : copyStarted ? "#F59E0B" : "#38BDF8"}`,
            boxShadow: copyDone
              ? "0 0 28px rgba(34,197,94,0.45)"
              : "0 0 24px rgba(56,189,248,0.35)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
            gap: 12,
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          }}
        >
          {!copyStarted ? (
            /* Idle glowing blue Gemini star */
            <svg viewBox="-60 -60 120 120" width={92} height={92}>
              <path
                d="M 0 -46 Q 8 -8 46 0 Q 8 8 0 46 Q -8 8 -46 0 Q -8 -8 0 -46 Z"
                fill="#7DD3FC"
                style={{ filter: "drop-shadow(0 0 12px rgba(56,189,248,0.9))" }}
              />
            </svg>
          ) : (
            <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 10 }}>
              <div
                style={{
                  fontSize: 15,
                  fontWeight: 900,
                  color: copyDone ? "#4ADE80" : "#FDE68A",
                  letterSpacing: "0.08em",
                  textAlign: "center",
                }}
              >
                {copyDone ? "COPY COMPLETE" : "GEMINI WEIGHTS"}
              </div>

              {/* Hydrogen bar */}
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "#E2E8F0", fontWeight: 700 }}>
                  <span>Hydrogen</span>
                  <span>{hydrogenPct}%</span>
                </div>
                <div style={{ height: 10, backgroundColor: "#1E293B", borderRadius: 2, marginTop: 3 }}>
                  <div style={{ width: `${hydrogenPct}%`, height: "100%", backgroundColor: copyDone ? "#22C55E" : "#38BDF8", borderRadius: 2 }} />
                </div>
              </div>

              {/* Carbon bar */}
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "#E2E8F0", fontWeight: 700 }}>
                  <span>Carbon</span>
                  <span>{carbonPct}%</span>
                </div>
                <div style={{ height: 10, backgroundColor: "#1E293B", borderRadius: 2, marginTop: 3 }}>
                  <div style={{ width: `${carbonPct}%`, height: "100%", backgroundColor: copyDone ? "#22C55E" : "#F59E0B", borderRadius: 2 }} />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 3. Animated SVG Layer: Bots, Cart, Cable & Escaping Blue Star */}
        <svg viewBox="0 0 1920 1080" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}>
          {/* Snaking black power cable from cart -> OLED screen */}
          {cableConnected ? (
            <g>
              <path
                d={`M ${cartX + 54} ${cartY - 40} C ${cartX + 260} ${cartY + 30}, 1360 720, 1522 442`}
                fill="none"
                stroke="#0F172A"
                strokeWidth={8}
                strokeLinecap="round"
              />
              {/* Pulsing golden data packets racing along the cable */}
              {copyStarted && !copyDone ? (
                <path
                  d={`M ${cartX + 54} ${cartY - 40} C ${cartX + 260} ${cartY + 30}, 1360 720, 1522 442`}
                  fill="none"
                  stroke="#FCD34D"
                  strokeWidth={3.5}
                  strokeDasharray="16 28"
                  strokeDashoffset={frame * 14}
                  opacity={0.95}
                />
              ) : null}
            </g>
          ) : null}

          {/* Rolling yellow hard-drive cart */}
          {cartVisible ? <HeistCart x={cartX} y={cartY} scale={0.95} glowing={copyDone} /> : null}

          {/* Bot 1: Lookout near door */}
          {b1Visible ? (
            <ClaudeBot
              x={b1X}
              y={b1Y}
              scale={0.86}
              walking={sec < 3.8 || sec >= 18.1}
              frame={frame}
              phase={0.2}
              facingLeft={sec >= 18.1}
              panic={inPanic}
              alert={sec >= 16.0 && sec < 18.6}
            />
          ) : null}

          {/* Bot 2: Pushing the yellow cart */}
          {cartVisible ? (
            <ClaudeBot
              x={b2X}
              y={b2Y}
              scale={0.92}
              walking={sec < 6.2 || sec >= 18.1}
              frame={frame}
              phase={1.1}
              facingLeft={sec >= 18.1}
              panic={inPanic}
            />
          ) : null}

          {/* Bot 3: Server rack tower base */}
          {b3Visible ? (
            <ClaudeBot
              x={b3X}
              y={b3Y}
              scale={0.96}
              walking={sec < 5.6 || sec >= 18.1}
              frame={frame}
              phase={2.2}
              facingLeft={sec >= 18.1}
              panic={inPanic}
            />
          ) : null}

          {/* Bot 4: Climbs onto Bot 3 to plug into high screen */}
          {b4Visible ? (
            <ClaudeBot
              x={b4BaseX}
              y={b4BaseY}
              scale={0.92}
              walking={sec < 6.3 || sec >= 18.1}
              frame={frame}
              phase={3.1}
              facingLeft={sec >= 18.1}
              panic={inPanic}
            />
          ) : null}

          {/* Escaping blue Gemini star chasing them out! */}
          {starVisible ? <GeminiStarBot x={starX} y={starY} scale={0.95} frame={frame} /> : null}
        </svg>
      </div>

      {/* 4. Subtle authentic CCTV scanlines + dark corner vignette */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: "repeating-linear-gradient(0deg, rgba(0,0,0,0.06) 0px, rgba(0,0,0,0.06) 1px, transparent 1px, transparent 4px)",
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 58%, rgba(0,0,0,0.62) 100%)",
          pointerEvents: "none",
        }}
      />

      {/* 5. Crisp CCTV Camera Chrome */}
      {/* Corner brackets */}
      {[
        { top: 28, left: 32, bt: true, bl: true },
        { top: 28, right: 32, bt: true, br: true },
        { bottom: 28, left: 32, bb: true, bl: true },
        { bottom: 28, right: 32, bb: true, br: true },
      ].map((c, idx) => (
        <div
          key={idx}
          style={{
            position: "absolute",
            width: 34,
            height: 34,
            top: c.top,
            bottom: c.bottom,
            left: c.left,
            right: c.right,
            borderTop: c.bt ? "3px solid rgba(248,250,252,0.72)" : undefined,
            borderBottom: c.bb ? "3px solid rgba(248,250,252,0.72)" : undefined,
            borderLeft: c.bl ? "3px solid rgba(248,250,252,0.72)" : undefined,
            borderRight: c.br ? "3px solid rgba(248,250,252,0.72)" : undefined,
            pointerEvents: "none",
          }}
        />
      ))}

      {/* Top-left REC + CAM 07 */}
      <div
        style={{
          position: "absolute",
          top: 42,
          left: 58,
          display: "flex",
          alignItems: "center",
          gap: 14,
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          fontSize: 28,
          fontWeight: 800,
          color: "#F8FAFC",
          letterSpacing: "0.08em",
          textShadow: "0 2px 8px rgba(0,0,0,0.8)",
        }}
      >
        <span
          style={{
            width: 18,
            height: 18,
            borderRadius: "50%",
            backgroundColor: "#EF4444",
            opacity: recBlink ? 1 : 0.25,
            display: "inline-block",
          }}
        />
        <span>REC</span>
        <span style={{ color: "rgba(248,250,252,0.85)", marginLeft: 10 }}>{CFG.camLabel}</span>
      </div>

      {/* Top-right ticking millisecond clock */}
      <div
        style={{
          position: "absolute",
          top: 42,
          right: 58,
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          fontSize: 28,
          fontWeight: 800,
          color: "#F8FAFC",
          letterSpacing: "0.08em",
          textShadow: "0 2px 8px rgba(0,0,0,0.8)",
        }}
      >
        {clockStr}
      </div>

      {/* Bottom-left DATA HALL / B */}
      <div
        style={{
          position: "absolute",
          bottom: 42,
          left: 58,
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          fontSize: 24,
          fontWeight: 800,
          color: "rgba(248,250,252,0.88)",
          letterSpacing: "0.08em",
          textShadow: "0 2px 8px rgba(0,0,0,0.8)",
        }}
      >
        {CFG.hallLabel}
      </div>

      {/* Bottom-center playful parody label */}
      <div
        style={{
          position: "absolute",
          bottom: 44,
          left: 0,
          right: 0,
          textAlign: "center",
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          fontSize: 20,
          fontWeight: 700,
          color: "rgba(248,250,252,0.75)",
          letterSpacing: "0.14em",
          textShadow: "0 2px 8px rgba(0,0,0,0.85)",
          pointerEvents: "none",
        }}
      >
        {CFG.disclaimer}
      </div>

      {/* Bottom-right deadpan PERSONS: 0 + quiet watermark */}
      <div style={{ position: "absolute", bottom: 42, right: 58, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
        <Watermark
          label={CFG.handle}
          variant="dark"
          style={{ fontSize: 16, fontWeight: 700, color: "rgba(248,250,252,0.58)", letterSpacing: "0.06em" }}
        />
        <span
          style={{
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
            fontSize: 24,
            fontWeight: 800,
            color: "#F8FAFC",
            letterSpacing: "0.08em",
            textShadow: "0 2px 8px rgba(0,0,0,0.8)",
          }}
        >
          PERSONS: 0
        </span>
      </div>
    </AbsoluteFill>
  );
};

