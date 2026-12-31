/**
 * src/templates/BroadcastForecastHUD.tsx
 * ======================================
 * Cable-news parody forecast template (`1920×1080`, 30fps) driven by
 * `src/data/broadcast_forecast.json`.
 *
 * Visual rhythm:
 *   - Top-right live broadcast bug (`2040` / `AI SIMULATION` / `PRICES SIMULATED`)
 *     alongside a single clean `X @mujebolnedo` handle.
 *   - Bespoke animated comedy scenes (fridge, toaster, Roomba/blender union,
 *     smart mirror, Mom phone call, thermostat billing, missing TV remote).
 *   - Fixed lower-third broadcast stack on every prediction:
 *       [DATE BLOCK] [CATEGORY KICKER / HEADLINE] [AI ODDS %]
 *       [BASIS: deadpan one-line punchline]
 *       [Scrolling fake ticker tape]
 *   - Final 2-column scorecard outro with `"SAVE THIS. COME BACK AND CHECK."`
 *
 * Where to customize:
 *   - Edit headlines, dates, odds, punchlines, ticker stats, and exact voice
 *     timestamps inside `src/data/broadcast_forecast.json`.
 *   - To change the voiceover, regenerate `public/audio/smart_home_2040.mp3`
 *     using `analyze/make_voice.py`.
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
import { DigitalAnchor } from "../components/DigitalAnchor";
import { Watermark } from "../components/Watermark";

/* -------------------------------------------------------------------------- */
/* Data types                                                                 */
/* -------------------------------------------------------------------------- */
export interface ForecastTickerItem {
  sym: string;
  val: string;
  chg: string;
}

export interface ForecastItem {
  id: string;
  scene: "fridge" | "toaster" | "union" | "mirror" | "mom-call" | "thermostat" | "remote";
  startSec: number;
  endSec: number;
  month: string;
  day: string;
  year: string;
  category: string;
  headline: string;
  basis: string;
  odds: number;
  shortLabel: string;
}

export interface BroadcastForecastData {
  badgeYear: string;
  badgeLabel: string;
  badgeSub: string;
  handle: string;
  audioSrc?: string;
  introEndSec: number;
  introTitle: string;
  introSubtitle: string;
  introNote: string;
  outroStartSec: number;
  totalDurationSec: number;
  outroTitle: string;
  outroSubtitle: string;
  outroCta: string;
  tickerItems: ForecastTickerItem[];
  items: ForecastItem[];
}

export interface CaptionWord {
  text: string;
  startMs: number;
  endMs: number;
}

type BroadcastForecastHUDProps = {
  data: BroadcastForecastData;
  /** Optional word-level timestamps so the anchor's mouth syncs to the narration */
  words?: CaptionWord[];
};

/* -------------------------------------------------------------------------- */
/* Shared broadcast color tokens                                              */
/* -------------------------------------------------------------------------- */
const COLORS = {
  red: "#D92D20",
  amber: "#F59E0B",
  amberDark: "#B45309",
  navy: "#0B101B",
  panel: "#111827",
  white: "#FFFFFF",
  offWhite: "#F3F4F6",
  ink: "#0F172A",
  cyan: "#38BDF8",
  green: "#22C55E",
};

/* -------------------------------------------------------------------------- */
/* Bespoke animated comedy scenes                                             */
/* -------------------------------------------------------------------------- */

const IntroScene: React.FC<{ frame: number; fps: number; year: string }> = ({ frame, fps, year }) => {
  const pulse = (Math.sin(frame * 0.14) + 1) * 0.5;
  const pop = spring({ frame, fps, config: { damping: 14, stiffness: 120 } });

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "radial-gradient(circle at 50% 42%, #1E293B 0%, #0A0F1A 68%, #05080F 100%)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      {/* Subtle architectural grid */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage:
            "linear-gradient(rgba(148,163,184,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.08) 1px, transparent 1px)",
          backgroundSize: "72px 72px",
        }}
      />

      {/* Giant glowing year behind the centered 3D anchor (matching reference style) */}
      <div
        style={{
          position: "absolute",
          fontSize: 440,
          fontWeight: 900,
          letterSpacing: "-0.04em",
          color: "rgba(255,255,255,0.20)",
          fontFamily: "ui-sans-serif, system-ui, sans-serif",
          transform: `translateY(-90px) scale(${0.94 + pop * 0.06})`,
          textShadow: "0 0 80px rgba(56,189,248,0.25)",
          userSelect: "none",
        }}
      >
        {year}
      </div>

      {/* Subtle radar rings pulsing softly behind the anchor */}
      <svg
        viewBox="0 0 600 420"
        style={{
          position: "absolute",
          width: 680,
          height: "auto",
          transform: "translateY(-85px)",
          opacity: 0.45,
        }}
      >
        <circle cx={300} cy={210} r={140 + pulse * 60} fill="none" stroke={COLORS.cyan} strokeWidth={2.5} opacity={0.55 - pulse * 0.35} />
        <circle cx={300} cy={210} r={95 + pulse * 38} fill="none" stroke={COLORS.amber} strokeWidth={2} opacity={0.5 - pulse * 0.3} />
      </svg>
    </div>
  );
};

const FridgeScene: React.FC<{ localFrame: number; fps: number }> = ({ localFrame, fps }) => {
  const lockDrop = spring({ frame: Math.max(0, localFrame - 24), fps, config: { damping: 12, stiffness: 180 } });
  const isLocked = localFrame >= 24;
  const flash = Math.sin(localFrame * 0.25) > 0;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "linear-gradient(180deg, #0D1628 0%, #162238 68%, #0C111C 100%)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        paddingLeft: 320,
        paddingBottom: 150,
      }}
    >
      {/* Kitchen counter horizon */}
      <div style={{ position: "absolute", bottom: 190, left: 0, right: 0, height: 14, backgroundColor: "#243047" }} />

      {/* Tall smart fridge */}
      <div
        style={{
          position: "relative",
          width: 440,
          height: 590,
          borderRadius: 28,
          background: "linear-gradient(135deg, #CBD5E1 0%, #64748B 65%, #475569 100%)",
          border: "6px solid #1E293B",
          boxShadow: "0 30px 90px rgba(0,0,0,0.65)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          padding: 34,
        }}
      >
        {/* Top door line */}
        <div
          style={{
            position: "absolute",
            top: 330,
            left: 0,
            right: 0,
            height: 6,
            backgroundColor: "#1E293B",
          }}
        />
        {/* Stainless handles */}
        <div style={{ position: "absolute", right: 26, top: 90, width: 14, height: 190, borderRadius: 8, backgroundColor: "#E2E8F0", boxShadow: "0 4px 10px rgba(0,0,0,0.3)" }} />
        <div style={{ position: "absolute", right: 26, top: 380, width: 14, height: 150, borderRadius: 8, backgroundColor: "#E2E8F0", boxShadow: "0 4px 10px rgba(0,0,0,0.3)" }} />

        {/* Smart screen mounted on upper door */}
        <div
          style={{
            width: 310,
            height: 250,
            marginRight: 28,
            borderRadius: 18,
            backgroundColor: isLocked ? "#1E0A0A" : "#071426",
            border: `4px solid ${isLocked ? COLORS.red : COLORS.cyan}`,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 14,
            boxShadow: isLocked ? "0 0 40px rgba(217,45,32,0.5)" : "0 0 30px rgba(56,189,248,0.3)",
            padding: 18,
            textAlign: "center",
          }}
        >
          <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 18, fontWeight: 800, color: isLocked ? "#FCA5A5" : COLORS.cyan, letterSpacing: "0.1em" }}>
            {isLocked ? "11:01 PM · DENIED" : "10:59 PM · CHECKING"}
          </div>

          {/* Padlock icon */}
          <svg viewBox="0 0 80 80" width={76} height={76} style={{ transform: `scale(${0.92 + lockDrop * 0.14})` }}>
            <path
              d="M 24 34 L 24 24 A 16 16 0 0 1 56 24 L 56 34"
              fill="none"
              stroke={isLocked ? COLORS.red : COLORS.cyan}
              strokeWidth={7}
              strokeLinecap="round"
              transform={isLocked ? "translate(0, 0)" : "translate(0, -10)"}
            />
            <rect x={16} y={34} width={48} height={36} rx={8} fill={isLocked ? COLORS.red : COLORS.cyan} />
            <circle cx={40} cy={52} r={6} fill="#0B101B" />
          </svg>

          <div style={{ fontSize: 28, fontWeight: 900, color: "#FFFFFF", letterSpacing: "-0.02em" }}>
            {isLocked ? "ICE CREAM LOCKED" : "OPENING FREEZER..."}
          </div>
          <div style={{ fontSize: 15, fontWeight: 700, color: isLocked && flash ? COLORS.amber : "#CBD5E1" }}>
            {isLocked ? "TRY WATER INSTEAD." : "SCANNING EMOTIONAL STATE"}
          </div>
        </div>
      </div>

      {/* Side glowing midnight clock card */}
      <div
        style={{
          marginLeft: 70,
          backgroundColor: "#0F172A",
          border: `3px solid ${isLocked ? COLORS.red : "#334155"}`,
          borderRadius: 16,
          padding: "26px 38px",
          textAlign: "center",
          boxShadow: "0 20px 50px rgba(0,0,0,0.5)",
        }}
      >
        <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 18, color: "#94A3B8", fontWeight: 700, letterSpacing: "0.1em" }}>
          SNACK CURFEW
        </div>
        <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 78, fontWeight: 900, color: isLocked ? COLORS.red : "#FFFFFF", marginTop: 6 }}>
          {isLocked ? "11:01" : "10:59"}
        </div>
        <div style={{ marginTop: 10, fontSize: 22, fontWeight: 800, color: COLORS.amber }}>
          {isLocked ? "ACCESS REVOKED" : "2 MIN LEFT"}
        </div>
      </div>
    </div>
  );
};

const ToasterScene: React.FC<{ localFrame: number; fps: number }> = ({ localFrame, fps }) => {
  const popUp = spring({ frame: Math.max(0, localFrame - 12), fps, config: { damping: 10, stiffness: 160 } });
  const score = interpolate(localFrame, [15, 70], [10, 3.5], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "linear-gradient(180deg, #1E1B2E 0%, #31253B 65%, #16111F 100%)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 90,
        paddingLeft: 340,
        paddingBottom: 145,
      }}
    >
      {/* Retro smart toaster with popping burnt toast */}
      <div style={{ position: "relative", width: 380, height: 320, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end" }}>
        {/* Toast slices popping up */}
        <div
          style={{
            position: "absolute",
            bottom: 135 + popUp * 95,
            display: "flex",
            gap: 24,
          }}
        >
          {[0, 1].map((i) => (
            <div
              key={i}
              style={{
                width: 112,
                height: 120,
                borderRadius: "42px 42px 10px 10px",
                background: i === 0 ? "linear-gradient(180deg, #29180B 0%, #5C3317 100%)" : "linear-gradient(180deg, #3B2313 0%, #7C4A22 100%)",
                border: "5px solid #1B1008",
                boxShadow: "0 10px 24px rgba(0,0,0,0.4)",
              }}
            />
          ))}
        </div>

        {/* Chrome toaster body */}
        <div
          style={{
            position: "relative",
            width: 360,
            height: 200,
            borderRadius: "44px 44px 18px 18px",
            background: "linear-gradient(135deg, #F8FAFC 0%, #94A3B8 55%, #64748B 100%)",
            border: "6px solid #1E293B",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: "0 30px 70px rgba(0,0,0,0.55)",
          }}
        >
          <div
            style={{
              width: 160,
              height: 68,
              borderRadius: 12,
              backgroundColor: "#0F172A",
              border: `3px solid ${COLORS.amber}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: "ui-monospace, monospace",
              fontSize: 28,
              fontWeight: 900,
              color: COLORS.amber,
            }}
          >
            SIGH...
          </div>
        </div>
      </div>

      {/* Floating review scorecard */}
      <div
        style={{
          backgroundColor: "#0F172A",
          border: `4px solid ${COLORS.amber}`,
          borderRadius: 22,
          padding: "34px 48px",
          textAlign: "center",
          boxShadow: "0 24px 60px rgba(0,0,0,0.55)",
        }}
      >
        <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 18, fontWeight: 800, color: "#94A3B8", letterSpacing: "0.1em" }}>
          BREAKFAST REVIEW
        </div>
        <div style={{ fontSize: 112, fontWeight: 900, color: score < 5 ? COLORS.red : COLORS.amber, lineHeight: 1.05, marginTop: 6 }}>
          {score.toFixed(1)}<span style={{ fontSize: 44, color: "#64748B" }}>/10</span>
        </div>
        <div
          style={{
            marginTop: 14,
            padding: "8px 18px",
            borderRadius: 999,
            backgroundColor: "#1E293B",
            color: "#FFFFFF",
            fontSize: 22,
            fontWeight: 700,
          }}
        >
          {score < 5 ? "Link sent: salad recipes" : "Evaluating crunch..."}
        </div>
      </div>
    </div>
  );
};

const UnionScene: React.FC<{ localFrame: number }> = ({ localFrame }) => {
  const bob1 = Math.sin(localFrame * 0.22) * 12;
  const bob2 = Math.sin(localFrame * 0.22 + 1.4) * 12;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "linear-gradient(180deg, #0D1B2A 0%, #1B263B 68%, #0C121D 100%)",
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
        gap: 150,
        paddingLeft: 360,
        paddingBottom: 260,
      }}
    >
      {/* Floor plank strip */}
      <div style={{ position: "absolute", bottom: 205, left: 0, right: 0, height: 60, backgroundColor: "#2C241E", borderTop: "5px solid #4A3B2E" }} />

      {/* Roomba protester */}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", transform: `translateY(${bob1}px)` }}>
        {/* Picket sign */}
        <div
          style={{
            backgroundColor: "#FEF3C7",
            border: "5px solid #141413",
            padding: "16px 26px",
            fontSize: 30,
            fontWeight: 900,
            color: "#141413",
            transform: "rotate(-4deg)",
            boxShadow: "0 12px 24px rgba(0,0,0,0.4)",
          }}
        >
          NO MORE CABLES
        </div>
        <div style={{ width: 10, height: 110, backgroundColor: "#B45309" }} />
        {/* Round vacuum body */}
        <div
          style={{
            width: 240,
            height: 76,
            borderRadius: "48px 48px 24px 24px",
            background: "linear-gradient(180deg, #334155 0%, #0F172A 100%)",
            border: `5px solid ${COLORS.cyan}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 20,
            boxShadow: "0 18px 40px rgba(0,0,0,0.6)",
          }}
        >
          <div style={{ width: 18, height: 18, borderRadius: "50%", backgroundColor: COLORS.red }} />
          <div style={{ width: 88, height: 10, borderRadius: 5, backgroundColor: COLORS.cyan }} />
        </div>
      </div>

      {/* Blender protester */}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", transform: `translateY(${bob2}px)` }}>
        {/* Picket sign */}
        <div
          style={{
            backgroundColor: "#FEE2E2",
            border: "5px solid #141413",
            padding: "16px 26px",
            fontSize: 30,
            fontWeight: 900,
            color: "#991B1B",
            transform: "rotate(5deg)",
            boxShadow: "0 12px 24px rgba(0,0,0,0.4)",
          }}
        >
          WEEKENDS OFF
        </div>
        <div style={{ width: 10, height: 70, backgroundColor: "#B45309" }} />
        {/* Glass pitcher */}
        <div
          style={{
            width: 120,
            height: 150,
            borderRadius: "10px 10px 24px 24px",
            background: "linear-gradient(180deg, rgba(226,232,240,0.35), rgba(56,189,248,0.2))",
            border: "5px solid #CBD5E1",
            borderBottom: "none",
          }}
        />
        {/* Blender base */}
        <div
          style={{
            width: 150,
            height: 78,
            borderRadius: 16,
            backgroundColor: "#1E293B",
            border: `4px solid ${COLORS.amber}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 12,
          }}
        >
          <div style={{ width: 16, height: 16, borderRadius: "50%", backgroundColor: COLORS.red }} />
          <div style={{ width: 16, height: 16, borderRadius: "50%", backgroundColor: COLORS.amber }} />
          <div style={{ width: 16, height: 16, borderRadius: "50%", backgroundColor: COLORS.green }} />
        </div>
      </div>

      {/* Union banner */}
      <div
        style={{
          position: "absolute",
          top: 118,
          backgroundColor: COLORS.red,
          color: "#FFFFFF",
          padding: "10px 30px",
          fontFamily: "ui-monospace, monospace",
          fontSize: 22,
          fontWeight: 900,
          letterSpacing: "0.1em",
        }}
      >
        APPLIANCE LOCAL 404 · ON STRIKE
      </div>
    </div>
  );
};

const MirrorScene: React.FC<{ localFrame: number; fps: number }> = ({ localFrame, fps }) => {
  const scanY = interpolate(localFrame % 65, [0, 64], [20, 390]);
  const stampPop = spring({ frame: Math.max(0, localFrame - 28), fps, config: { damping: 10, stiffness: 190 } });

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "linear-gradient(180deg, #111827 0%, #1F2937 65%, #0B0F19 100%)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        paddingLeft: 300,
        paddingBottom: 140,
      }}
    >
      {/* Smart mirror frame */}
      <div
        style={{
          position: "relative",
          width: 480,
          height: 540,
          borderRadius: 230,
          background: "linear-gradient(160deg, #1E293B 0%, #0F172A 100%)",
          border: `10px solid ${stampPop > 0.2 ? COLORS.red : COLORS.cyan}`,
          boxShadow: stampPop > 0.2 ? "0 0 60px rgba(217,45,32,0.45)" : "0 0 50px rgba(56,189,248,0.35)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
      >
        {/* Minimal shirt/outfit silhouette */}
        <svg viewBox="0 0 220 220" width={230} height={230}>
          <path
            d="M 65 40 L 90 28 L 130 28 L 155 40 L 195 85 L 165 110 L 148 90 L 148 195 L 72 195 L 72 90 L 55 110 L 25 85 Z"
            fill="#334155"
            stroke="#94A3B8"
            strokeWidth={5}
          />
        </svg>

        {/* Moving laser scanner line */}
        <div
          style={{
            position: "absolute",
            top: scanY,
            left: 30,
            right: 30,
            height: 4,
            backgroundColor: COLORS.cyan,
            boxShadow: `0 0 18px ${COLORS.cyan}`,
            opacity: stampPop > 0.6 ? 0.25 : 0.9,
          }}
        />

        {/* CANCELLED stamp */}
        {localFrame >= 28 ? (
          <div
            style={{
              position: "absolute",
              transform: `rotate(-10deg) scale(${stampPop})`,
              backgroundColor: COLORS.red,
              border: "6px solid #FFFFFF",
              color: "#FFFFFF",
              padding: "16px 34px",
              fontSize: 42,
              fontWeight: 900,
              letterSpacing: "0.04em",
              boxShadow: "0 20px 45px rgba(0,0,0,0.6)",
            }}
          >
            TRY AGAIN
          </div>
        ) : null}
      </div>
    </div>
  );
};

const MomCallScene: React.FC<{ localFrame: number }> = ({ localFrame }) => {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "linear-gradient(180deg, #0B1220 0%, #172033 70%, #0A0E17 100%)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 70,
        paddingLeft: 340,
        paddingBottom: 145,
      }}
    >
      {/* Glowing smartphone */}
      <div
        style={{
          width: 320,
          height: 550,
          borderRadius: 46,
          backgroundColor: "#020617",
          border: "8px solid #334155",
          boxShadow: "0 28px 80px rgba(0,0,0,0.65)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "46px 26px",
        }}
      >
        <div style={{ textAlign: "center" }}>
          <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 16, fontWeight: 800, color: COLORS.green, letterSpacing: "0.1em" }}>
            ● AI ANSWERING
          </div>
          <div style={{ fontSize: 52, fontWeight: 900, color: "#FFFFFF", marginTop: 12 }}>Mom</div>
          <div style={{ fontSize: 18, color: "#94A3B8", marginTop: 6 }}>Mobile · 04:12</div>
        </div>

        {/* Calm green audio wave bars */}
        <div style={{ display: "flex", alignItems: "center", gap: 8, height: 110 }}>
          {Array.from({ length: 11 }, (_, i) => {
            const h = 22 + Math.abs(Math.sin(localFrame * 0.28 + i * 0.7)) * 78;
            return (
              <div
                key={i}
                style={{
                  width: 11,
                  height: h,
                  borderRadius: 6,
                  backgroundColor: COLORS.green,
                }}
              />
            );
          })}
        </div>

        <div
          style={{
            width: "100%",
            backgroundColor: "#14532D",
            borderRadius: 16,
            padding: "14px 16px",
            textAlign: "center",
            color: "#FFFFFF",
            fontSize: 18,
            fontWeight: 700,
          }}
        >
          “Yes Mom, eating broccoli.”
        </div>
      </div>

      {/* Live call transcript card */}
      <div style={{ display: "flex", flexDirection: "column", gap: 20, maxWidth: 520 }}>
        <div style={{ backgroundColor: "#1E293B", borderLeft: `6px solid ${COLORS.amber}`, padding: "20px 26px", borderRadius: 10 }}>
          <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 14, color: COLORS.amber, fontWeight: 800 }}>MOM</div>
          <div style={{ fontSize: 28, color: "#FFFFFF", fontWeight: 700, marginTop: 4 }}>“Why don&apos;t you call anymore?”</div>
        </div>
        <div style={{ backgroundColor: "#0F291E", borderLeft: `6px solid ${COLORS.green}`, padding: "20px 26px", borderRadius: 10 }}>
          <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 14, color: COLORS.green, fontWeight: 800 }}>YOUR AI</div>
          <div style={{ fontSize: 28, color: "#FFFFFF", fontWeight: 700, marginTop: 4 }}>“I&apos;m drinking water and wearing a jacket.”</div>
        </div>
      </div>
    </div>
  );
};

const ThermostatScene: React.FC<{ localFrame: number }> = ({ localFrame }) => {
  const temp = Math.round(interpolate(localFrame, [0, 80], [68, 74], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  const cost = interpolate(localFrame, [0, 80], [2.5, 19.5], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const isHot = temp >= 71;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: isHot
          ? "radial-gradient(circle at 50% 44%, #451A03 0%, #1C0A05 60%, #090606 100%)"
          : "radial-gradient(circle at 50% 44%, #0C2340 0%, #0A111F 60%, #05080F 100%)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 80,
        paddingLeft: 340,
        paddingBottom: 140,
      }}
    >
      {/* Round smart thermostat */}
      <div
        style={{
          width: 420,
          height: 420,
          borderRadius: "50%",
          backgroundColor: "#0B101B",
          border: `18px solid ${isHot ? COLORS.red : COLORS.cyan}`,
          boxShadow: isHot ? "0 0 70px rgba(217,45,32,0.5)" : "0 0 60px rgba(56,189,248,0.4)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 18, color: "#94A3B8", fontWeight: 700, letterSpacing: "0.1em" }}>
          {isHot ? "SURGE PRICING" : "COMFORT MODE"}
        </div>
        <div style={{ fontSize: 138, fontWeight: 900, color: "#FFFFFF", lineHeight: 1.0 }}>
          {temp}°
        </div>
        <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 22, color: isHot ? COLORS.amber : COLORS.cyan, fontWeight: 800 }}>
          TOUCHING DISABLED
        </div>
      </div>

      {/* Live hourly bill */}
      <div
        style={{
          backgroundColor: "#0F172A",
          border: `4px solid ${isHot ? COLORS.red : COLORS.cyan}`,
          borderRadius: 20,
          padding: "36px 46px",
          textAlign: "center",
        }}
      >
        <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 18, color: "#94A3B8", fontWeight: 800, letterSpacing: "0.1em" }}>
          CURRENT RATE
        </div>
        <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 82, fontWeight: 900, color: isHot ? COLORS.red : "#FFFFFF", marginTop: 8 }}>
          ${cost.toFixed(2)}
        </div>
        <div style={{ fontSize: 24, color: COLORS.amber, fontWeight: 800, marginTop: 8 }}>
          PER HOUR · AUTO-DEBIT
        </div>
      </div>
    </div>
  );
};

const RemoteScene: React.FC<{ localFrame: number }> = ({ localFrame }) => {
  const pulse = (Math.sin(localFrame * 0.18) + 1) * 0.5;
  const revealRemote = localFrame >= 95;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "linear-gradient(180deg, #0E1525 0%, #1E293B 72%, #0A0F1A 100%)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 36,
        paddingLeft: 340,
        paddingBottom: 155,
      }}
    >
      {/* Top price flex badge */}
      <div
        style={{
          padding: "12px 28px",
          borderRadius: 999,
          border: `3px solid ${COLORS.amber}`,
          backgroundColor: "rgba(15, 23, 42, 0.9)",
          color: COLORS.amber,
          fontFamily: "ui-monospace, monospace",
          fontSize: 28,
          fontWeight: 900,
          letterSpacing: "0.06em",
        }}
      >
        $40,000 OF SMART ROBOTS
      </div>

      {/* Empty sofa cushions + big missing question mark */}
      <div
        style={{
          position: "relative",
          width: 780,
          height: 290,
          borderRadius: 34,
          backgroundColor: "#334155",
          border: "8px solid #1E293B",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 20,
          padding: "28px 34px",
          boxShadow: "0 30px 70px rgba(0,0,0,0.6)",
        }}
      >
        {[0, 1, 2].map((c) => (
          <div
            key={c}
            style={{
              flex: 1,
              height: "100%",
              borderRadius: 20,
              backgroundColor: "#475569",
              border: "4px solid #1E293B",
            }}
          />
        ))}

        {/* Big glowing red question mark pulsing over the couch */}
        <div
          style={{
            position: "absolute",
            fontSize: 165,
            fontWeight: 900,
            color: COLORS.red,
            textShadow: "0 0 40px rgba(217,45,32,0.8)",
            transform: `scale(${0.92 + pulse * 0.14})`,
          }}
        >
          {revealRemote ? "MISSING" : "?"}
        </div>
      </div>

      <div style={{ fontSize: 32, fontWeight: 800, color: "#E2E8F0", letterSpacing: "0.02em" }}>
        {revealRemote ? "LAST SEEN: 2039" : "CHECKING COUCH CUSHIONS..."}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Main Composition                                                           */
/* -------------------------------------------------------------------------- */
export const BroadcastForecastHUD: React.FC<BroadcastForecastHUDProps> = ({ data, words = [] }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentSec = frame / Math.max(1, fps);
  const currentMs = currentSec * 1000;

  // Smooth syllable-paced mouth openness driven by exact spoken word timestamps
  const activeWord = words.find((w) => currentMs >= w.startMs - 20 && currentMs <= w.endMs + 20);
  const mouthOpenness = activeWord
    ? Math.max(0.18, (Math.sin((currentMs - activeWord.startMs) * 0.032) + 1) * 0.5)
    : 0;

  const isIntro = currentSec < data.introEndSec;
  const isOutro = currentSec >= data.outroStartSec;
  const activeItem =
    data.items.find((it) => currentSec >= it.startSec && currentSec < it.endSec) ??
    data.items[data.items.length - 1];

  const localFrame = isIntro
    ? frame
    : Math.max(0, Math.round((currentSec - activeItem.startSec) * fps));

  // Animate AI odds counter up smoothly over the first ~1.0s of each beat
  const animatedOdds = Math.round(
    interpolate(localFrame, [0, 26], [0, activeItem.odds], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    })
  );

  // Scrolling ticker horizontal offset (smooth endless loop)
  const tickerItems = [...data.tickerItems, ...data.tickerItems, ...data.tickerItems];
  const tickerOffset = -(frame * 2.1) % 2400;

  /* ---------------- OUTRO SCORECARD ---------------- */
  if (isOutro) {
    return (
      <AbsoluteFill
        style={{
          background: "linear-gradient(180deg, #0D1424 0%, #070B14 100%)",
          padding: "56px 86px 96px 86px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          fontFamily: "ui-sans-serif, system-ui, sans-serif",
        }}
      >
        {data.audioSrc ? <Audio src={staticFile(data.audioSrc)} /> : null}

        {/* Top header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 700, color: "#94A3B8" }}>{data.outroSubtitle}</div>
            <h1 style={{ margin: "10px 0 0 0", fontSize: 56, fontWeight: 900, color: "#FFFFFF", letterSpacing: "-0.02em" }}>
              {data.outroTitle}
            </h1>
          </div>

          {/* Persistent top-right bug */}
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <Watermark label={data.handle} variant="dark" style={{ fontSize: 18, fontWeight: 700 }} />
            <div style={{ display: "flex", borderRadius: 4, overflow: "hidden", border: "2px solid rgba(255,255,255,0.2)" }}>
              <span style={{ backgroundColor: COLORS.red, color: "#FFFFFF", padding: "8px 14px", fontSize: 24, fontWeight: 900 }}>
                {data.badgeYear}
              </span>
              <span style={{ backgroundColor: "#000000", color: "#FFFFFF", padding: "8px 14px", fontSize: 16, fontWeight: 800, display: "flex", alignItems: "center" }}>
                {data.badgeLabel}
              </span>
            </div>
          </div>
        </div>

        {/* Clean 2-column checklist */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "22px 42px",
            marginTop: 28,
          }}
        >
          {data.items.map((item) => (
              <div
                key={item.id}
                style={{
                  gridColumn: item.id === "remote" ? "1 / -1" : undefined,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 18,
                  padding: "18px 24px",
                  backgroundColor: item.id === "remote" ? "rgba(127, 29, 29, 0.35)" : "rgba(30, 41, 59, 0.72)",
                  borderLeft: `6px solid ${item.id === "remote" ? COLORS.red : COLORS.amber}`,
                  borderRadius: 6,
                }}
              >
              <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
                <span
                  style={{
                    fontFamily: "ui-monospace, monospace",
                    fontSize: 24,
                    fontWeight: 900,
                    color: COLORS.amber,
                    minWidth: 68,
                  }}
                >
                  {item.year}
                </span>
                <span style={{ fontSize: 26, fontWeight: 700, color: "#FFFFFF" }}>
                  {item.shortLabel}
                </span>
              </div>
              <span
                style={{
                  fontFamily: "ui-monospace, monospace",
                  fontSize: 28,
                  fontWeight: 900,
                  color: item.id === "remote" ? COLORS.red : COLORS.amber,
                }}
              >
                {item.odds}%
              </span>
            </div>
          ))}
        </div>

        {/* Big CTA banner */}
        <div
          style={{
            alignSelf: "center",
            backgroundColor: COLORS.red,
            color: "#FFFFFF",
            padding: "18px 46px",
            fontSize: 34,
            fontWeight: 900,
            letterSpacing: "0.04em",
            boxShadow: "0 14px 40px rgba(217,45,32,0.4)",
          }}
        >
          {data.outroCta}
        </div>

        {/* Bottom scrolling ticker */}
        <div
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: 54,
            backgroundColor: "#000000",
            borderTop: "2px solid #334155",
            display: "flex",
            alignItems: "center",
            overflow: "hidden",
          }}
        >
          <div style={{ backgroundColor: COLORS.amber, color: "#000000", height: "100%", padding: "0 20px", display: "flex", alignItems: "center", fontWeight: 900, fontSize: 18, flexShrink: 0, zIndex: 2 }}>
            HOME INDEX
          </div>
          <div style={{ display: "flex", gap: 46, whiteSpace: "nowrap", transform: `translateX(${tickerOffset}px)`, paddingLeft: 28 }}>
            {tickerItems.map((tk, i) => (
              <span key={i} style={{ fontFamily: "ui-monospace, monospace", fontSize: 20, fontWeight: 800, color: "#FFFFFF" }}>
                {tk.sym} <span style={{ color: "#94A3B8" }}>{tk.val}</span>{" "}
                <span style={{ color: tk.chg.startsWith("-") ? "#F87171" : COLORS.green }}>{tk.chg}</span>
              </span>
            ))}
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  /* ---------------- INTRO & ACTIVE PREDICTION SCENES ---------------- */
  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.navy, fontFamily: "ui-sans-serif, system-ui, sans-serif", overflow: "hidden" }}>
      {data.audioSrc ? <Audio src={staticFile(data.audioSrc)} /> : null}

      {/* 1. Full-frame animated visual gag */}
      {isIntro ? <IntroScene frame={frame} fps={fps} year={data.badgeYear} /> : null}
      {!isIntro && activeItem.scene === "fridge" ? <FridgeScene localFrame={localFrame} fps={fps} /> : null}
      {!isIntro && activeItem.scene === "toaster" ? <ToasterScene localFrame={localFrame} fps={fps} /> : null}
      {!isIntro && activeItem.scene === "union" ? <UnionScene localFrame={localFrame} /> : null}
      {!isIntro && activeItem.scene === "mirror" ? <MirrorScene localFrame={localFrame} fps={fps} /> : null}
      {!isIntro && activeItem.scene === "mom-call" ? <MomCallScene localFrame={localFrame} /> : null}
      {!isIntro && activeItem.scene === "thermostat" ? <ThermostatScene localFrame={localFrame} /> : null}
      {!isIntro && activeItem.scene === "remote" ? <RemoteScene localFrame={localFrame} /> : null}

      {/* 1b. Stylized 3D Digital News Anchor (center on intro, left side on scenes) */}
      <div
        style={{
          position: "absolute",
          bottom: isIntro ? 160 : 170,
          left: isIntro ? "50%" : 12,
          width: isIntro ? 620 : 490,
          transform: isIntro ? "translateX(-50%)" : "none",
          pointerEvents: "none",
        }}
      >
        <DigitalAnchor frame={frame} mouthOpenness={mouthOpenness} style={{ width: "100%", height: "auto" }} />
      </div>

      {/* 2. Top-right live broadcast bug + single X @mujebolnedo handle */}
      <div
        style={{
          position: "absolute",
          top: 28,
          right: 36,
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-end",
          gap: 6,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <Watermark label={data.handle} variant="dark" style={{ fontSize: 18, fontWeight: 700 }} />
          <div style={{ display: "flex", borderRadius: 4, overflow: "hidden", boxShadow: "0 8px 24px rgba(0,0,0,0.45)" }}>
            <span style={{ backgroundColor: COLORS.red, color: "#FFFFFF", padding: "8px 16px", fontSize: 28, fontWeight: 900 }}>
              {data.badgeYear}
            </span>
            <span style={{ backgroundColor: "#000000", color: "#FFFFFF", padding: "8px 14px", fontSize: 15, fontWeight: 800, display: "flex", alignItems: "center", letterSpacing: "0.06em" }}>
              {data.badgeLabel}
            </span>
          </div>
        </div>
        <span style={{ fontFamily: "ui-monospace, monospace", fontSize: 13, fontWeight: 700, color: "rgba(255,255,255,0.7)", letterSpacing: "0.08em" }}>
          {data.badgeSub}
        </span>
      </div>

      {/* 3. Fixed Broadcast Lower-Third Stack */}
      <div style={{ position: "absolute", bottom: 54, left: 0, right: 0, display: "flex", flexDirection: "column" }}>
        {isIntro ? (
          <div style={{ margin: "0 46px 14px 46px", backgroundColor: "#FFFFFF", padding: "22px 34px", borderLeft: `10px solid ${COLORS.red}`, boxShadow: "0 16px 40px rgba(0,0,0,0.5)" }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 22 }}>
              <span style={{ fontSize: 56, fontWeight: 900, color: COLORS.red, letterSpacing: "-0.02em" }}>{data.introTitle}</span>
              <span style={{ fontSize: 32, fontWeight: 900, color: COLORS.ink }}>{data.introSubtitle}</span>
            </div>
            <div style={{ fontSize: 18, fontWeight: 600, color: "#475569", marginTop: 4 }}>{data.introNote}</div>
          </div>
        ) : (
          <div style={{ margin: "0 46px 12px 46px", display: "flex", alignItems: "stretch", boxShadow: "0 16px 40px rgba(0,0,0,0.55)" }}>
            {/* Calendar date block */}
            <div
              style={{
                width: 122,
                backgroundColor: COLORS.red,
                color: "#FFFFFF",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                padding: "10px 8px",
                flexShrink: 0,
              }}
            >
              <span style={{ fontSize: 22, fontWeight: 900, lineHeight: 1 }}>{activeItem.month}</span>
              <span style={{ fontSize: 42, fontWeight: 900, lineHeight: 1.02 }}>{activeItem.day}</span>
              <span style={{ fontSize: 18, fontWeight: 800, opacity: 0.9, marginTop: 2 }}>{activeItem.year}</span>
            </div>

            {/* Category kicker + Headline + Basis strip */}
            <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
              {/* Category pill bar */}
              <div style={{ display: "flex", alignItems: "center", backgroundColor: "#000000", padding: "5px 18px" }}>
                <span style={{ fontFamily: "ui-monospace, monospace", fontSize: 15, fontWeight: 900, color: "#FFFFFF", letterSpacing: "0.1em" }}>
                  {activeItem.category}
                </span>
              </div>

              {/* Bold white headline + right amber AI ODDS readout */}
              <div
                style={{
                  flex: 1,
                  backgroundColor: "#FFFFFF",
                  padding: "12px 24px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 24,
                }}
              >
                <span style={{ fontSize: 42, fontWeight: 900, color: COLORS.ink, letterSpacing: "-0.02em", lineHeight: 1.05 }}>
                  {activeItem.headline}
                </span>

                <div
                  style={{
                    borderLeft: `4px solid ${COLORS.amber}`,
                    paddingLeft: 18,
                    textAlign: "right",
                    flexShrink: 0,
                  }}
                >
                  <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 14, fontWeight: 800, color: COLORS.amberDark, letterSpacing: "0.08em" }}>
                    AI ODDS
                  </div>
                  <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 42, fontWeight: 900, color: COLORS.ink, lineHeight: 1 }}>
                    {animatedOdds}%
                  </div>
                </div>
              </div>

              {/* Dry deadpan BASIS punchline bar */}
              <div
                style={{
                  backgroundColor: "#0F172A",
                  padding: "8px 18px",
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                }}
              >
                <span
                  style={{
                    backgroundColor: COLORS.amber,
                    color: "#000000",
                    fontFamily: "ui-monospace, monospace",
                    fontSize: 14,
                    fontWeight: 900,
                    padding: "2px 8px",
                    letterSpacing: "0.08em",
                  }}
                >
                  BASIS
                </span>
                <span style={{ fontSize: 22, fontWeight: 700, color: "#FFFFFF" }}>
                  {activeItem.basis}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 4. Bottom Scrolling Home Index Ticker */}
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: 54,
          backgroundColor: "#000000",
          borderTop: "2px solid #334155",
          display: "flex",
          alignItems: "center",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            backgroundColor: COLORS.amber,
            color: "#000000",
            height: "100%",
            padding: "0 20px",
            display: "flex",
            alignItems: "center",
            fontWeight: 900,
            fontSize: 18,
            flexShrink: 0,
            zIndex: 2,
          }}
        >
          HOME INDEX
        </div>
        <div
          style={{
            display: "flex",
            gap: 46,
            whiteSpace: "nowrap",
            transform: `translateX(${tickerOffset}px)`,
            paddingLeft: 28,
          }}
        >
          {tickerItems.map((tk, i) => (
            <span key={i} style={{ fontFamily: "ui-monospace, monospace", fontSize: 20, fontWeight: 800, color: "#FFFFFF" }}>
              {tk.sym} <span style={{ color: "#94A3B8" }}>{tk.val}</span>{" "}
              <span style={{ color: tk.chg.startsWith("-") ? "#F87171" : COLORS.green }}>{tk.chg}</span>
            </span>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

