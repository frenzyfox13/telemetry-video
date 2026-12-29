/**
 * src/templates/OnTheRecordHUD.tsx
 * ================================
 * Editorial news-desk broadcast breakdown template (`on-the-record` preset).
 *
 * Inspired by calm, print-grade fact-check reels:
 *   - Warm archival paper canvas (`#F3EFE6`) with crisp charcoal ink borders (`#141413`).
 *   - Center-locked MediaPipe face mesh overlay (only tracks the main podium speaker,
 *     never jumping to people standing behind on the left or right).
 *   - Real analog semicircular VU meter (`dBFS`) driven by the clip's actual audio track.
 *   - 3 live topic tally bars counting claims as they are spoken in the clip.
 *   - Dynamic beat banner + bottom-strip synced captions with speaker tag.
 *   - Full-duration 3-row timeline strip (`Audio level`, `Face angle`, `Claim count`)
 *     with a crisp moving playhead across all 3 rows.
 *   - Honest footer disclaimer: face angles and sound levels cannot establish a lie.
 *
 * Where to customize:
 *   - Edit title, captions, claim hit timestamps, category labels, and beat banners
 *     inside `src/data/on_the_record_cues.json` without re-running Python extraction.
 *   - Adjust `PALETTE` below to tweak paper, ink, or accent colors across the entire screen.
 */

import React, { useMemo } from "react";
import { AbsoluteFill, OffthreadVideo, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Watermark } from "../components/Watermark";

/* -------------------------------------------------------------------------- */
/* Types — kept explicit so TypeScript validates data from both JSON files    */
/* -------------------------------------------------------------------------- */

export interface OnTheRecordFrame {
  f: number;
  t: number;
  dbfs: number;
  found: boolean;
  tilt: number;
  drop: number;
  pitch: number;
  eye: number;
  le: [number, number];
  re: [number, number];
  box: [number, number, number, number];
  pts: [number, number][];
}

export interface OnTheRecordData {
  preset: "on-the-record";
  meta: {
    fileName: string;
    width: number;
    height: number;
    fps: number;
    durationSec: number;
    frameCount: number;
    hasAudio: boolean;
    videoSrc: string;
  };
  meshEdges: [number, number][];
  summary: {
    detectedFrames: number;
    totalFrames: number;
    detectionPct: number;
    medianDrop: number;
    peakDbfs: number;
    avgDbfs: number;
  };
  chart: {
    dbfs: number[];
    tilt: number[];
    pitch: number[];
  };
  frames: OnTheRecordFrame[];
}

export interface OnTheRecordCategory {
  id: string;
  label: string;
  color: string;
  /** Maximum slots shown on the horizontal tally meter */
  maxSlots?: number;
  /** Timestamps (in seconds) when a matching phrase is spoken */
  hits: number[];
}

export interface OnTheRecordCaption {
  startSec: number;
  endSec: number;
  speaker: string;
  speakerColor?: string;
  tag?: string;
  text: string;
}

export interface OnTheRecordBeat {
  startSec: number;
  endSec: number;
  pill: string;
  banner: string;
  bannerColor: string;
}

export interface OnTheRecordFollowUpLine {
  speaker: string;
  text: string;
}

export interface OnTheRecordFollowUpCard {
  durationFrames: number;
  badge: string;
  heading: string;
  lines: OnTheRecordFollowUpLine[];
  note: string;
}

export interface OnTheRecordCues {
  seriesLabel: string;
  title: string;
  clipBadge: string;
  handle: string;
  sourceLabel?: string;
  disclaimer: string;
  tallyHeading: string;
  tallySubheading: string;
  categories: OnTheRecordCategory[];
  beats: OnTheRecordBeat[];
  captions: OnTheRecordCaption[];
  /** Optional text-only end card (e.g. a follow-up exchange not inside the audio clip) */
  followUpCard?: OnTheRecordFollowUpCard;
}

type OnTheRecordHUDProps = {
  telemetry: OnTheRecordData;
  cues: OnTheRecordCues;
};

/* -------------------------------------------------------------------------- */
/* Editorial Color Tokens (warm newsprint, dark ink, disciplined accents)     */
/* -------------------------------------------------------------------------- */
const PALETTE = {
  paper: "#F3EFE6",
  panel: "#FAF7F1",
  white: "#FFFFFF",
  ink: "#141413",
  stone: "#57534E",
  muted: "#78716C",
  rule: "#D5CEC0",
  audio: "#C2410C",
  angle: "#2B6CB0",
  count: "#1D6F63",
  gold: "#EAB308",
  meterRed: "#B91C1C",
};

const DBFS_MIN = -55;
const DBFS_MAX = -10;

/* -------------------------------------------------------------------------- */
/* Helper: Analog Semicircular VU Meter (-55 to -10 dBFS)                     */
/* -------------------------------------------------------------------------- */
const VuMeter: React.FC<{ dbfs: number }> = ({ dbfs }) => {
  const clamped = Math.max(DBFS_MIN, Math.min(DBFS_MAX, dbfs));
  const norm = (clamped - DBFS_MIN) / (DBFS_MAX - DBFS_MIN);
  // Wide classic broadcast sweep: -66° (quiet left) to +66° (loud right)
  const angleDeg = -66 + norm * 132;
  const cx = 210;
  const cy = 186;
  const r = 148;

  const polar = (deg: number, radius: number) => {
    // 0° points straight up (-90° in SVG coordinates)
    const rad = ((deg - 90) * Math.PI) / 180;
    return {
      x: cx + Math.cos(rad) * radius,
      y: cy + Math.sin(rad) * radius,
    };
  };

  const arcPath = (startDeg: number, endDeg: number, radius: number) => {
    const s = polar(startDeg, radius);
    const e = polar(endDeg, radius);
    const large = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
    return `M ${s.x.toFixed(1)} ${s.y.toFixed(1)} A ${radius} ${radius} 0 ${large} 1 ${e.x.toFixed(1)} ${e.y.toFixed(1)}`;
  };

  const needleTip = polar(angleDeg, r - 14);
  // Highlight red peak zone above -20 dBFS
  const redStartDeg = -66 + ((-20 - DBFS_MIN) / (DBFS_MAX - DBFS_MIN)) * 132;

  return (
    <svg viewBox="0 0 420 250" style={{ width: "100%", height: "auto", display: "block" }}>
      {/* Outer baseline arc */}
      <path d={arcPath(-66, redStartDeg, r)} fill="none" stroke={PALETTE.ink} strokeWidth={2.2} strokeOpacity={0.28} />
      {/* Red peak zone (-20 to -10 dBFS) */}
      <path d={arcPath(redStartDeg, 66, r)} fill="none" stroke={PALETTE.meterRed} strokeWidth={4} strokeOpacity={0.85} />

      {/* Minor ticks every 5 dB + major labeled ticks */}
      {[-55, -50, -45, -40, -35, -30, -25, -20, -15, -10].map((val) => {
        const isMajor = val === -55 || val === -45 || val === -35 || val === -25 || val === -15 || val === -10;
        const deg = -66 + ((val - DBFS_MIN) / (DBFS_MAX - DBFS_MIN)) * 132;
        const p1 = polar(deg, isMajor ? r - 18 : r - 10);
        const p2 = polar(deg, r + 2);
        const labelPos = polar(deg, r - 38);
        const isRed = val >= -20;
        return (
          <g key={val}>
            <line
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke={isRed ? PALETTE.meterRed : PALETTE.ink}
              strokeWidth={isMajor ? 2.2 : 1.2}
              strokeOpacity={isMajor ? 0.85 : 0.45}
            />
            {isMajor ? (
              <text
                x={labelPos.x}
                y={labelPos.y + 4}
                textAnchor="middle"
                fontSize={15}
                fontWeight={700}
                fill={isRed ? PALETTE.meterRed : PALETTE.stone}
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              >
                {val}
              </text>
            ) : null}
          </g>
        );
      })}

      {/* Needle — sweeps cleanly above the digital readout below */}
      <line
        x1={cx}
        y1={cy}
        x2={needleTip.x}
        y2={needleTip.y}
        stroke={PALETTE.meterRed}
        strokeWidth={3.8}
        strokeLinecap="round"
      />
      <circle cx={cx} cy={cy} r={8.5} fill={PALETTE.ink} />
      <circle cx={cx} cy={cy} r={3.5} fill={PALETTE.paper} />

      {/* Digital readout tucked cleanly BELOW the pivot circle (zero needle overlap) */}
      <text
        x={cx}
        y={236}
        textAnchor="middle"
        fontSize={36}
        fontWeight={800}
        fill={PALETTE.ink}
        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        letterSpacing="-0.03em"
      >
        {dbfs.toFixed(1)} <tspan fontSize={22} fontWeight={700} fill={PALETTE.stone}>dBFS</tspan>
      </text>
    </svg>
  );
};

/* -------------------------------------------------------------------------- */
/* Main Composition                                                           */
/* -------------------------------------------------------------------------- */
export const OnTheRecordHUD: React.FC<OnTheRecordHUDProps> = ({ telemetry, cues }) => {
  const frameIdx = useCurrentFrame();
  const { fps } = useVideoConfig();

  const frames = telemetry.frames ?? [];
  const totalFrames = Math.max(1, frames.length);
  const current = frames[Math.min(totalFrames - 1, frameIdx)] ?? frames[0];
  const currentSec = current?.t ?? frameIdx / Math.max(1, fps);
  const totalSec = Math.max(1, telemetry.meta?.durationSec ?? totalFrames / Math.max(1, fps));
  const progressPct = Math.max(0, Math.min(100, (currentSec / totalSec) * 100));

  // Optional follow-up quote end card (shown AFTER the briefing clip ends)
  const isFollowUpCard = Boolean(cues.followUpCard) && frameIdx >= totalFrames;

  // Active beat banner & video status pill
  const activeBeat = useMemo(() => {
    const found = cues.beats?.find((b) => currentSec >= b.startSec && currentSec < b.endSec);
    return found ?? cues.beats?.[cues.beats.length - 1] ?? {
      startSec: 0,
      endSec: totalSec,
      pill: "ON THE RECORD",
      banner: cues.title,
      bannerColor: PALETTE.ink,
    };
  }, [cues.beats, cues.title, currentSec, totalSec]);

  // Active caption line
  const activeCaption = useMemo(() => {
    return (
      cues.captions?.find((c) => currentSec >= c.startSec && currentSec < c.endSec) ??
      cues.captions?.[0] ??
      null
    );
  }, [cues.captions, currentSec]);

  // Live tally counts computed strictly from spoken timestamps
  const categoryCounts = useMemo(() => {
    return (cues.categories ?? []).map((cat) => {
      const count = (cat.hits ?? []).filter((t) => currentSec >= t).length;
      return { ...cat, count };
    });
  }, [cues.categories, currentSec]);

  const totalClaimsSoFar = categoryCounts.reduce((acc, c) => acc + c.count, 0);

  // All claim hit timestamps combined (for the bottom green timeline step chart)
  const allHitTimes = useMemo(() => {
    return (cues.categories ?? [])
      .flatMap((cat) => cat.hits ?? [])
      .sort((a, b) => a - b);
  }, [cues.categories]);
  const maxTotalHits = Math.max(1, allHitTimes.length);

  // Build SVG paths once for the bottom 3-row timeline strip
  const timelinePaths = useMemo(() => {
    const width = 1520;
    const dbfsArr = telemetry.chart?.dbfs ?? [];
    const tiltArr = telemetry.chart?.tilt ?? [];
    const countN = Math.max(2, dbfsArr.length);

    // 1. Audio level waveform ribbon (mapped -55..0 dBFS -> bottom..top inside 32px height)
    const audioBars = dbfsArr.map((v, i) => {
      const x = (i / (countN - 1)) * width;
      const h = Math.max(2, ((v - -55) / 55) * 28);
      return { x, h };
    });

    // 2. Face tilt line (mapped -15°..+15° -> 32..2 inside 34px height)
    const tiltPath = tiltArr
      .map((deg, i) => {
        const x = (i / Math.max(1, tiltArr.length - 1)) * width;
        const clamped = Math.max(-14, Math.min(14, deg));
        const y = 17 - (clamped / 14) * 14;
        return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(" ");

    // 3. Cumulative claim count step line
    const stepSamples = 180;
    const stepPath = Array.from({ length: stepSamples }, (_, i) => {
      const sec = (i / (stepSamples - 1)) * totalSec;
      const x = (i / (stepSamples - 1)) * width;
      const c = allHitTimes.filter((t) => sec >= t).length;
      const y = 30 - (c / maxTotalHits) * 24;
      return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    }).join(" ");

    return { width, audioBars, tiltPath, stepPath };
  }, [telemetry.chart, allHitTimes, maxTotalHits, totalSec]);

  // Head readout label: eye tilt angle + calm reading indicator (notes vs. camera)
  const tiltVal = current?.tilt ?? 0;
  const tiltLabel = `TILT ${tiltVal >= 0 ? "+" : ""}${tiltVal.toFixed(1)}°`;
  const pitchVal = current?.pitch ?? 0;
  const gazeNote = pitchVal > 2.2 ? "LOOKING DOWN" : pitchVal < -2.2 ? "LOOKING UP" : "LEVEL";

  // Anchor coordinates for the eye tilt line & floating tag inside the video (1000 × 562.5 SVG space)
  const svgW = 1000;
  const svgH = 562.5;
  const leX = (current?.le?.[0] ?? 0.48) * svgW;
  const leY = (current?.le?.[1] ?? 0.32) * svgH;
  const reX = (current?.re?.[0] ?? 0.52) * svgW;
  const reY = (current?.re?.[1] ?? 0.32) * svgH;
  const eyeMidY = (leY + reY) * 0.5;
  const box = current?.box ?? [0.4, 0.14, 0.6, 0.46];
  const bx1 = box[0] * svgW;
  const by1 = box[1] * svgH;
  const bx2 = box[2] * svgW;
  const by2 = box[3] * svgH;
  const cornerLen = 18;

  // Callout tag sits to the RIGHT of Trump's face (clean dark flag area — keeps Rubio unobstructed)
  const tagAnchorX = Math.min(svgW - 180, bx2 + 24);
  const tagAnchorY = Math.max(40, Math.min(svgH - 120, eyeMidY - 20));

  // Separate text-only follow-up quote card (after the main audio-video finishes)
  if (isFollowUpCard && cues.followUpCard) {
    const card = cues.followUpCard;
    return (
      <AbsoluteFill
        style={{
          backgroundColor: PALETTE.paper,
          padding: "38px 64px 32px 64px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          fontFamily: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
        }}
      >
        {/* Top rule matching main reel */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            paddingBottom: 16,
            borderBottom: `2.5px solid ${PALETTE.ink}`,
          }}
        >
          <div style={{ display: "flex", alignItems: "baseline", gap: 18 }}>
            <span
              style={{
                fontFamily: 'Georgia, "Times New Roman", serif',
                fontStyle: "italic",
                fontSize: 32,
                fontWeight: 700,
                color: PALETTE.audio,
              }}
            >
              {cues.seriesLabel}
            </span>
            <div style={{ width: 2, height: 28, backgroundColor: PALETTE.rule, alignSelf: "center" }} />
            <span
              style={{
                fontFamily: 'Georgia, "Times New Roman", serif',
                fontSize: 34,
                fontWeight: 700,
                color: PALETTE.ink,
              }}
            >
              {card.heading}
            </span>
          </div>
          <Watermark
            label={cues.handle}
            variant="light"
            style={{ fontSize: 18, fontWeight: 700, color: PALETTE.ink, letterSpacing: "0.04em" }}
          />
        </div>

        {/* Center editorial quote block */}
        <div
          style={{
            maxWidth: 1380,
            margin: "0 auto",
            width: "100%",
            backgroundColor: PALETTE.panel,
            border: `2px solid ${PALETTE.ink}`,
            padding: "46px 60px",
            boxShadow: "0 16px 36px rgba(20, 20, 19, 0.10)",
            display: "flex",
            flexDirection: "column",
            gap: 28,
          }}
        >
          <div
            style={{
              alignSelf: "flex-start",
              padding: "7px 14px",
              backgroundColor: PALETTE.audio,
              color: "#FFFFFF",
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
              fontSize: 15,
              fontWeight: 800,
              letterSpacing: "0.08em",
            }}
          >
            {card.badge}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            {card.lines.map((line, i) => {
              const isTrump = line.speaker.toUpperCase().includes("TRUMP");
              return (
                <div
                  key={i}
                  style={{
                    display: "flex",
                    alignItems: "baseline",
                    gap: 24,
                    paddingBottom: i < card.lines.length - 1 ? 18 : 0,
                    borderBottom: i < card.lines.length - 1 ? `1px solid ${PALETTE.rule}` : "none",
                  }}
                >
                  <span
                    style={{
                      width: 150,
                      flexShrink: 0,
                      fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                      fontSize: 16,
                      fontWeight: 800,
                      letterSpacing: "0.08em",
                      color: isTrump ? PALETTE.audio : PALETTE.stone,
                    }}
                  >
                    {line.speaker}
                  </span>
                  <span
                    style={{
                      fontFamily: 'Georgia, "Times New Roman", serif',
                      fontSize: isTrump ? 38 : 32,
                      fontWeight: isTrump ? 700 : 400,
                      fontStyle: isTrump ? "normal" : "italic",
                      color: PALETTE.ink,
                      lineHeight: 1.24,
                    }}
                  >
                    {line.text}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer note explicitly stating text-only context */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: 15,
            color: PALETTE.muted,
            fontWeight: 500,
          }}
        >
          <span>{card.note}</span>
          <span>{cues.disclaimer}</span>
        </div>
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill
      style={{
        backgroundColor: PALETTE.paper,
        padding: "26px 40px 20px 40px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        gap: 16,
        fontFamily: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
      }}
    >
      {/* ------------------------------------------------------------------ */}
      {/* 1. HEADER BAR                                                      */}
      {/* ------------------------------------------------------------------ */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 24,
          paddingBottom: 14,
          borderBottom: `2.5px solid ${PALETTE.ink}`,
        }}
      >
        <div style={{ display: "flex", alignItems: "baseline", gap: 18 }}>
          <span
            style={{
              fontFamily: 'Georgia, "Times New Roman", serif',
              fontStyle: "italic",
              fontSize: 32,
              fontWeight: 700,
              color: PALETTE.audio,
              letterSpacing: "-0.01em",
              whiteSpace: "nowrap",
            }}
          >
            {cues.seriesLabel}
          </span>
          <div style={{ width: 2, height: 30, backgroundColor: PALETTE.rule, alignSelf: "center" }} />
          <h1
            style={{
              margin: 0,
              fontFamily: 'Georgia, "Times New Roman", serif',
              fontSize: 40,
              fontWeight: 700,
              color: PALETTE.ink,
              letterSpacing: "-0.02em",
              lineHeight: 1.05,
            }}
          >
            {cues.title}
          </h1>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <Watermark
            label={cues.handle}
            variant="light"
            style={{ fontSize: 18, fontWeight: 700, color: PALETTE.ink, letterSpacing: "0.04em" }}
          />
          <div
            style={{
              padding: "7px 14px",
              border: `1.5px solid ${PALETTE.ink}`,
              backgroundColor: PALETTE.white,
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
              fontSize: 15,
              fontWeight: 800,
              letterSpacing: "0.08em",
              color: PALETTE.ink,
              whiteSpace: "nowrap",
            }}
          >
            {cues.clipBadge}
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* 2. MAIN SPLIT: VIDEO + MESH (LEFT) | METER + TALLY + BANNER (RIGHT)*/}
      {/* ------------------------------------------------------------------ */}
      <div style={{ display: "flex", gap: 24, flex: 1, minHeight: 0 }}>
        {/* LEFT COLUMN — Video + Center-Face Mesh + Caption Strip */}
        <div
          style={{
            flex: 1.82,
            display: "flex",
            flexDirection: "column",
            border: `2px solid ${PALETTE.ink}`,
            backgroundColor: PALETTE.ink,
            overflow: "hidden",
          }}
        >
          {/* Video frame with center-speaker SVG overlay (keeps original audio!) */}
          <div style={{ position: "relative", flex: 1, backgroundColor: "#0B0B0C", overflow: "hidden" }}>
            <OffthreadVideo
              src={staticFile(telemetry.meta.videoSrc)}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                display: "block",
              }}
            />

            {/* Top-left subtle elapsed timestamp stamp */}
            <div
              style={{
                position: "absolute",
                top: 18,
                left: 18,
                padding: "6px 12px",
                backgroundColor: "rgba(20, 20, 19, 0.80)",
                border: "1px solid rgba(255,255,255,0.22)",
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                fontSize: 16,
                fontWeight: 700,
                letterSpacing: "0.06em",
                color: "#F8FAFC",
              }}
            >
              {currentSec.toFixed(1)}s / {totalSec.toFixed(1)}s
            </div>

            {/* Bottom-left active topic pill */}
            <div
              style={{
                position: "absolute",
                bottom: 16,
                left: 18,
                padding: "7px 14px",
                backgroundColor: "rgba(20, 20, 19, 0.84)",
                borderLeft: `4px solid ${activeBeat.bannerColor}`,
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                fontSize: 15,
                fontWeight: 800,
                letterSpacing: "0.08em",
                color: "#FFFFFF",
              }}
            >
              {activeBeat.pill}
            </div>

            {/* Live Center-Speaker Face Mesh & Tilt Overlay (Trump ONLY) */}
            {current?.pts && current.pts.length > 0 ? (
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                style={{
                  position: "absolute",
                  inset: 0,
                  width: "100%",
                  height: "100%",
                  pointerEvents: "none",
                }}
              >
                {/* Delicate translucent wireframe lines */}
                {telemetry.meshEdges.map(([a, b], idx) => {
                  const pa = current.pts[a];
                  const pb = current.pts[b];
                  if (!pa || !pb) return null;
                  return (
                    <line
                      key={idx}
                      x1={pa[0] * svgW}
                      y1={pa[1] * svgH}
                      x2={pb[0] * svgW}
                      y2={pb[1] * svgH}
                      stroke="rgba(255, 255, 255, 0.42)"
                      strokeWidth={1.05}
                    />
                  );
                })}

                {/* Soft glowing corner framing brackets around center speaker */}
                <g stroke="rgba(255, 255, 255, 0.72)" strokeWidth={2} fill="none">
                  <path d={`M ${bx1} ${by1 + cornerLen} L ${bx1} ${by1} L ${bx1 + cornerLen} ${by1}`} />
                  <path d={`M ${bx2 - cornerLen} ${by1} L ${bx2} ${by1} L ${bx2} ${by1 + cornerLen}`} />
                  <path d={`M ${bx1} ${by2 - cornerLen} L ${bx1} ${by2} L ${bx1 + cornerLen} ${by2}`} />
                  <path d={`M ${bx2 - cornerLen} ${by2} L ${bx2} ${by2} L ${bx2} ${by2 - cornerLen}`} />
                </g>

                {/* Eye-to-eye tilt line & golden iris rings */}
                <line
                  x1={leX}
                  y1={leY}
                  x2={reX}
                  y2={reY}
                  stroke={PALETTE.gold}
                  strokeWidth={2}
                />
                <circle cx={leX} cy={leY} r={8} fill="none" stroke={PALETTE.gold} strokeWidth={2} />
                <circle cx={reX} cy={reY} r={8} fill="none" stroke={PALETTE.gold} strokeWidth={2} />
                <circle cx={leX} cy={leY} r={2} fill={PALETTE.gold} />
                <circle cx={reX} cy={reY} r={2} fill={PALETTE.gold} />

                {/* Connector line to tilt callout badge on the right side */}
                <line
                  x1={tagAnchorX}
                  y1={tagAnchorY + 20}
                  x2={Math.max(leX, reX) + 10}
                  y2={eyeMidY}
                  stroke="rgba(255, 255, 255, 0.85)"
                  strokeWidth={1.6}
                />
                <circle cx={Math.max(leX, reX) + 10} cy={eyeMidY} r={3} fill="#FFFFFF" />

                {/* Crisp floating angle badge */}
                <g transform={`translate(${tagAnchorX}, ${tagAnchorY})`}>
                  <rect
                    width={150}
                    height={40}
                    rx={3}
                    fill="rgba(20, 20, 19, 0.88)"
                    stroke="rgba(255, 255, 255, 0.35)"
                    strokeWidth={1.2}
                  />
                  <text
                    x={75}
                    y={26}
                    textAnchor="middle"
                    fontSize={16}
                    fontWeight={800}
                    fill="#FFFFFF"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    letterSpacing="0.04em"
                  >
                    {tiltLabel}
                  </text>
                </g>
              </svg>
            ) : null}

            {/* Small top-right live reading direction pill */}
            <div
              style={{
                position: "absolute",
                top: 18,
                right: 18,
                padding: "6px 12px",
                backgroundColor:
                  gazeNote === "LOOKING UP" ? "rgba(29, 111, 99, 0.9)" : "rgba(20, 20, 19, 0.80)",
                border: "1px solid rgba(255,255,255,0.22)",
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                fontSize: 15,
                fontWeight: 800,
                letterSpacing: "0.08em",
                color: "#FFFFFF",
              }}
            >
              {gazeNote}
            </div>
          </div>

          {/* Caption bar attached tightly beneath the video */}
          <div
            style={{
              height: 82,
              backgroundColor: PALETTE.panel,
              borderTop: `2px solid ${PALETTE.ink}`,
              display: "flex",
              alignItems: "center",
              padding: "0 20px",
              gap: 18,
            }}
          >
            <div
              style={{
                padding: "7px 14px",
                backgroundColor: activeCaption?.speakerColor ?? PALETTE.audio,
                color: "#FFFFFF",
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                fontSize: 15,
                fontWeight: 800,
                letterSpacing: "0.08em",
                whiteSpace: "nowrap",
                flexShrink: 0,
              }}
            >
              {activeCaption?.speaker ?? "TRUMP"}
            </div>
            <div
              style={{
                fontFamily: 'Georgia, "Times New Roman", serif',
                fontSize: 28,
                fontWeight: 700,
                color: PALETTE.ink,
                lineHeight: 1.18,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {activeCaption ? `“${activeCaption.text}”` : ""}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN — Analog dBFS Meter + 3 Claim Tally Bars + Beat Banner */}
        <div style={{ flex: 0.92, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 16 }}>
          {/* Analog Audio Level Card */}
          <div
            style={{
              backgroundColor: PALETTE.panel,
              border: `1.5px solid ${PALETTE.rule}`,
              padding: "16px 20px 10px 20px",
              display: "flex",
              flexDirection: "column",
              gap: 4,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                fontSize: 15,
                fontWeight: 800,
                letterSpacing: "0.1em",
                color: PALETTE.stone,
              }}
            >
              <span>LEVEL</span>
              <span>dBFS</span>
            </div>
            <VuMeter dbfs={current?.dbfs ?? -50} />
          </div>

          {/* 3-Category Claim Tally Card */}
          <div
            style={{
              flex: 1,
              backgroundColor: PALETTE.panel,
              border: `1.5px solid ${PALETTE.rule}`,
              padding: "22px 24px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              gap: 24,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "baseline",
                paddingBottom: 12,
                borderBottom: `1.5px solid ${PALETTE.rule}`,
              }}
            >
              <span
                style={{
                  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                  fontSize: 16,
                  fontWeight: 800,
                  letterSpacing: "0.08em",
                  color: PALETTE.ink,
                }}
              >
                {cues.tallyHeading}
              </span>
              <span
                style={{
                  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                  fontSize: 13,
                  fontWeight: 700,
                  letterSpacing: "0.1em",
                  color: PALETTE.muted,
                }}
              >
                {cues.tallySubheading}
              </span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
              {categoryCounts.map((cat) => {
                const slots = Math.max(cat.maxSlots ?? 3, cat.hits.length, 1);
                return (
                  <div
                    key={cat.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 14,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          width: 6,
                          height: 40,
                          backgroundColor: cat.color,
                          flexShrink: 0,
                        }}
                      />
                      <span
                        style={{
                          fontSize: 22,
                          fontWeight: 700,
                          color: PALETTE.ink,
                          lineHeight: 1.15,
                        }}
                      >
                        {cat.label}
                      </span>
                    </div>

                    {/* Crisp segmented meter blocks */}
                    <div style={{ display: "flex", alignItems: "center", gap: 7, flexShrink: 0 }}>
                      {Array.from({ length: slots }, (_, idx) => {
                        const filled = idx < cat.count;
                        return (
                          <div
                            key={idx}
                            style={{
                              width: 16,
                              height: 26,
                              backgroundColor: filled ? cat.color : "#E4DDD0",
                              borderRadius: 2,
                            }}
                          />
                        );
                      })}
                      <span
                        style={{
                          marginLeft: 8,
                          minWidth: 24,
                          textAlign: "right",
                          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                          fontSize: 26,
                          fontWeight: 800,
                          color: PALETTE.ink,
                        }}
                      >
                        {cat.count}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bold Dynamic Beat Banner */}
          <div
            style={{
              height: 78,
              backgroundColor: activeBeat.bannerColor,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "0 20px",
              boxShadow: "0 6px 16px rgba(20, 20, 19, 0.14)",
            }}
          >
            <span
              style={{
                fontFamily: 'Georgia, "Times New Roman", serif',
                fontSize: 30,
                fontWeight: 700,
                color: "#FFFFFF",
                letterSpacing: "-0.01em",
                textAlign: "center",
                lineHeight: 1.1,
              }}
            >
              {activeBeat.banner}
            </span>
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* 3. BOTTOM FULL-DURATION 3-ROW TIMELINE STRIP                       */}
      {/* ------------------------------------------------------------------ */}
      <div
        style={{
          backgroundColor: PALETTE.panel,
          border: `1.5px solid ${PALETTE.rule}`,
          padding: "12px 20px 10px 20px",
          display: "flex",
          flexDirection: "column",
          gap: 6,
        }}
      >
        {[
          {
            label: "Audio level",
            color: PALETTE.audio,
            value: `${(current?.dbfs ?? -50).toFixed(1)} dBFS`,
            render: (
              <svg viewBox={`0 0 ${timelinePaths.width} 32`} preserveAspectRatio="none" style={{ width: "100%", height: 28 }}>
                {timelinePaths.audioBars.map((bar, idx) => (
                  <rect
                    key={idx}
                    x={bar.x}
                    y={30 - bar.h}
                    width={4.5}
                    height={bar.h}
                    fill={PALETTE.audio}
                    opacity={0.72}
                  />
                ))}
              </svg>
            ),
          },
          {
            label: "Face angle",
            color: PALETTE.angle,
            value: `${tiltVal >= 0 ? "+" : ""}${tiltVal.toFixed(1)}°`,
            render: (
              <svg viewBox={`0 0 ${timelinePaths.width} 34`} preserveAspectRatio="none" style={{ width: "100%", height: 28 }}>
                <line x1={0} y1={17} x2={timelinePaths.width} y2={17} stroke={PALETTE.rule} strokeDasharray="4 4" strokeWidth={1.2} />
                <path d={timelinePaths.tiltPath} fill="none" stroke={PALETTE.angle} strokeWidth={2.6} />
              </svg>
            ),
          },
          {
            label: "Claim count",
            color: PALETTE.count,
            value: `${totalClaimsSoFar} total`,
            render: (
              <svg viewBox={`0 0 ${timelinePaths.width} 32`} preserveAspectRatio="none" style={{ width: "100%", height: 26 }}>
                <line x1={0} y1={30} x2={timelinePaths.width} y2={30} stroke={PALETTE.rule} strokeWidth={1.2} />
                <path d={timelinePaths.stepPath} fill="none" stroke={PALETTE.count} strokeWidth={2.6} />
                {allHitTimes.map((hitSec, idx) => (
                  <circle
                    key={idx}
                    cx={(hitSec / totalSec) * timelinePaths.width}
                    cy={30 - ((idx + 1) / maxTotalHits) * 24}
                    r={4.2}
                    fill={PALETTE.count}
                  />
                ))}
              </svg>
            ),
          },
        ].map((row) => (
          <div key={row.label} style={{ display: "flex", alignItems: "center", gap: 16 }}>
            {/* Row label */}
            <div style={{ width: 148, display: "flex", alignItems: "center", gap: 9, flexShrink: 0 }}>
              <span
                style={{
                  width: 9,
                  height: 9,
                  borderRadius: "50%",
                  backgroundColor: row.color,
                  display: "inline-block",
                }}
              />
              <span style={{ fontSize: 16, fontWeight: 700, color: PALETTE.ink }}>{row.label}</span>
            </div>

            {/* Chart strip + crisp vertical playhead */}
            <div style={{ position: "relative", flex: 1, height: 28, display: "flex", alignItems: "center" }}>
              {row.render}
              <div
                style={{
                  position: "absolute",
                  top: -3,
                  bottom: -3,
                  left: `${progressPct}%`,
                  width: 2.5,
                  backgroundColor: PALETTE.ink,
                }}
              />
            </div>

            {/* Live numeric readout */}
            <div
              style={{
                width: 118,
                textAlign: "right",
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                fontSize: 16,
                fontWeight: 800,
                color: row.color,
                flexShrink: 0,
              }}
            >
              {row.value}
            </div>
          </div>
        ))}
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* 4. SOURCE & HONESTY FOOTER                                         */}
      {/* ------------------------------------------------------------------ */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          fontSize: 14,
          color: PALETTE.muted,
          fontWeight: 500,
        }}
      >
        <span>{cues.sourceLabel || ""}</span>
        <span>{cues.disclaimer}</span>
      </div>
    </AbsoluteFill>
  );
};
