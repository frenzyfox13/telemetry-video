/**
 * src/templates/SportsHUD.tsx
 * ===========================
 * Upgraded 4:5 portrait (1080 × 1350) broadcast breakdown template (`SportsHUD`).
 * Upgraded in place so text and numbers are large, legible on mobile, and never
 * buried under X / Reels / video player scrub bars.
 *
 * Layout:
 *   - Top ~48% (648px tall): Edge-to-edge video preserving original audio, phase
 *     pill, live timer/frame counter, and OPTIONAL pose tracking brackets/trail
 *     (toggle off anytime via `showTracking: false` in `cues.json` or `--no-tracking`).
 *   - Optional red alert strip between video and dashboard during peak beats
 *     (driven by `alertBanner` inside `src/data/cues.json`).
 *   - Bottom ~52% (clean white `#FFFFFF` dashboard):
 *       - Bold title + uppercase subtitle + bordered timer pill
 *       - 4 stacked, full-width AI rows with icon badge, model name, solid
 *         color-coded action pill, smoothly counting `%` readout, crisp 1-line
 *         commentary quote, and right-side mini rising sparkline (`INTENSITY`)
 *       - Safe ~64px bottom footer margin containing ONLY `<Watermark />`
 *
 * Where to customize:
 *   - Edit titles, `showTracking`, `alertBanner`, and per-beat `action`/`pct`/`text`
 *     directly inside `src/data/cues.json`.
 */

import React from "react";
import {
  AbsoluteFill,
  OffthreadVideo,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { StatusPill } from "../components/MetricBadge";
import { CornerReticle } from "../components/Reticle";
import type { CuesData, NormalizedPoint, VideoMeta } from "../components/TelemetryTypes";
import { Watermark } from "../components/Watermark";

export interface SportsFrame {
  frame: number;
  timeSec: number;
  poseDetected: boolean;
  box: { x: number; y: number; w: number; h: number };
  callout: NormalizedPoint;
  trail: NormalizedPoint[];
  velocity: number;
}

export interface SportsTelemetryData {
  preset: "sports";
  meta: VideoMeta;
  segments: { startSec: number; endSec: number; label: string }[];
  frames: SportsFrame[];
}

export interface CommentaryLine {
  startSec: number;
  endSec: number;
  text: string;
  /** Solid pill label such as "FLAG BLAST", "ZOOM IN", "TRACK SQUAD" */
  action?: string;
  /** Target percentage readout for this beat (0..100) */
  pct?: number;
}

export interface CommentaryTrack {
  name: string;
  color: string;
  lines: CommentaryLine[];
}

export interface AlertBannerCue {
  startSec: number;
  endSec: number;
  text: string;
}

type SportsHUDProps = {
  telemetry: SportsTelemetryData;
  cues: CuesData & {
    subtitle?: string;
    showTracking?: boolean;
    metricLabel?: string;
    watermark?: string;
    alertBanner?: AlertBannerCue;
    commentary?: CommentaryTrack[];
  };
};

const DEFAULT_TRACKS: CommentaryTrack[] = [
  { name: "Astra 6.3", color: "#D97706", lines: [] },
  { name: "Opus 5.6", color: "#2563EB", lines: [] },
  { name: "Grok", color: "#059669", lines: [] },
  { name: "DeepSeek", color: "#DB2777", lines: [] },
];

/** Compact colored geometric icon for each AI row */
const TrackIcon: React.FC<{ index: number; color: string }> = ({ index, color }) => {
  const stroke = { stroke: color, strokeWidth: 2.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" };
  return (
    <svg width={20} height={20} viewBox="0 0 24 24">
      {index === 0 ? (
        <path d="M12 3l2.6 5.6L21 9.5l-4.5 4.2 1.1 6.3L12 17l-5.6 3 1.1-6.3L3 9.5l6.4-.9L12 3z" {...stroke} />
      ) : index === 1 ? (
        <>
          <circle cx="12" cy="12" r="8" {...stroke} />
          <circle cx="12" cy="12" r="3" fill={color} />
        </>
      ) : index === 2 ? (
        <path d="M13 2L4 14h7l-1 8 10-12h-7l0-8z" {...stroke} />
      ) : (
        <>
          <path d="M3 17l6-6 4 4 8-8" {...stroke} />
          <path d="M17 7h4v4" {...stroke} />
        </>
      )}
    </svg>
  );
};

/** Right-side mini rising sparkline chart (`THREAT LEVEL` / `HYPE LEVEL`) */
const MiniSparkline: React.FC<{
  color: string;
  pct: number;
  label: string;
  frame: number;
  trackIdx: number;
}> = ({ color, pct, label, frame, trackIdx }) => {
  const w = 152;
  const h = 48;
  const level = Math.max(0.12, Math.min(1, pct / 100));
  const points = Array.from({ length: 10 }).map((_, i) => {
    const t = i / 9;
    const ripple = Math.sin(frame * 0.08 + trackIdx * 1.3 + i * 0.9) * 0.06;
    const val = Math.max(0.08, Math.min(0.96, 0.14 + t * level * 0.78 + ripple));
    return [i * (w / 9), h - 4 - val * (h - 10)] as [number, number];
  });
  const path = points.map(([x, y], i) => `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const [lastX, lastY] = points[points.length - 1];
  const fillPath = `${path} L ${w} ${h} L 0 ${h} Z`;

  return (
    <div style={{ width: w, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4, flexShrink: 0 }}>
      <span
        style={{
          fontSize: 13,
          fontWeight: 800,
          letterSpacing: "0.08em",
          color: "#475569",
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        }}
      >
        {label}
      </span>
      <svg width={w} height={h} style={{ display: "block", overflow: "visible" }}>
        <line x1={0} y1={h - 4} x2={w} y2={h - 4} stroke="#CBD5E1" strokeWidth={1.5} />
        <path d={fillPath} fill={color} fillOpacity={0.14} />
        <path d={path} fill="none" stroke={color} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={lastX} cy={lastY} r={5} fill={color} stroke="#FFFFFF" strokeWidth={2} />
      </svg>
    </div>
  );
};

export const SportsHUD: React.FC<SportsHUDProps> = ({ telemetry, cues }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();

  const accentColor = cues.accentColor || "#F59E0B";
  const currentSec = frame / Math.max(1, fps);
  const totalSec = (telemetry.meta?.durationSec ?? (telemetry.frames?.length || 1) / Math.max(1, fps));
  const safeFrames = telemetry.frames ?? [];
  const safeSegments = telemetry.segments ?? [];
  const frameIdx = Math.min(Math.max(0, frame), Math.max(0, safeFrames.length - 1));
  const data = safeFrames[frameIdx];

  const activeSegment =
    safeSegments.find((s) => currentSec >= s.startSec && currentSec <= s.endSec) ??
    safeSegments[0];
  const phaseLabel = activeSegment?.label ?? "FRAME BY FRAME";

  const showTracking = cues.showTracking !== false;
  const poseVisible = showTracking && Boolean(data?.poseDetected);

  // Top ~42% video stage geometry (1080 × 567 inside 1080 × 1350) for maximum dashboard readability
  const videoH = Math.round(height * 0.42);

  // Optional red alert strip sliding in cleanly during peak beat
  const alertCue = cues.alertBanner;
  const alertActive = Boolean(
    alertCue && currentSec >= alertCue.startSec && currentSec <= alertCue.endSec
  );
  const alertAnim = alertActive && alertCue
    ? spring({
      frame: Math.max(0, frame - Math.round(alertCue.startSec * fps)),
      fps,
      config: { damping: 18, stiffness: 180 },
    })
    : 0;
  const alertHeight = alertActive ? Math.round(alertAnim * 46) : 0;

  // Map normalized pose coordinates onto edge-to-edge video (`objectFit: cover`)
  const trailPoints = data?.trail ?? [];
  const trailPath =
    poseVisible && trailPoints.length > 1
      ? trailPoints
        .map((pt, i) => `${i === 0 ? "M" : "L"} ${(pt.x * width).toFixed(1)} ${(pt.y * videoH).toFixed(1)}`)
        .join(" ")
      : "";

  const boxX = (data?.box?.x ?? 0.3) * width;
  const boxY = (data?.box?.y ?? 0.14) * videoH;
  const boxW = (data?.box?.w ?? 0.3) * width;
  const boxH = Math.max(40, Math.min((data?.box?.h ?? 0.65) * videoH, videoH - boxY - 12));
  const calloutX = (data?.callout?.x ?? 0.5) * width;
  const calloutY = (data?.callout?.y ?? 0.45) * videoH;

  const activeHeadline =
    cues.headlines?.find((h) => currentSec >= h.startSec && currentSec <= h.endSec)?.text ??
    cues.headline ??
    "What would each AI do?";
  const tracks = cues.commentary && cues.commentary.length >= 4 ? cues.commentary.slice(0, 4) : DEFAULT_TRACKS;
  const metricLabel = cues.metricLabel || "INTENSITY";

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#FFFFFF",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        fontFamily: "ui-sans-serif, system-ui, -apple-system, sans-serif",
      }}
    >
      {/* 1. TOP ~48%: Edge-to-edge video stage (unmuted for original audio) */}
      <div
        style={{
          position: "relative",
          width,
          height: videoH,
          backgroundColor: "#090D16",
          overflow: "hidden",
          flexShrink: 0,
        }}
      >
        {telemetry.meta?.videoSrc ? (
          <OffthreadVideo
            src={staticFile(telemetry.meta.videoSrc)}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : null}

        {/* Subtle top gradient so pills remain readable */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "linear-gradient(180deg, rgba(6,10,20,0.48) 0%, rgba(6,10,20,0.02) 30%, rgba(6,10,20,0.12) 100%)",
            pointerEvents: "none",
          }}
        />

        {/* Optional pose tracking brackets, arc trail & callout */}
        {poseVisible ? (
          <svg width={width} height={videoH} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
            <CornerReticle
              x={boxX}
              y={boxY}
              width={boxW}
              height={boxH}
              color={accentColor}
              cornerLength={24}
              strokeWidth={3}
            />

            {trailPath ? (
              <path
                d={trailPath}
                fill="none"
                stroke={accentColor}
                strokeWidth={3.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeOpacity={0.85}
              />
            ) : null}

            <g transform={`translate(${calloutX}, ${calloutY})`}>
              <circle cx={0} cy={0} r={16} fill="rgba(245, 158, 11, 0.2)" stroke={accentColor} strokeWidth={2.5} />
              <circle cx={0} cy={0} r={4} fill="#FFFFFF" />
            </g>
          </svg>
        ) : null}

        {/* Top-left phase pill */}
        <div style={{ position: "absolute", top: 24, left: 26, transform: "scale(1.22)", transformOrigin: "top left" }}>
          <StatusPill label={phaseLabel} accentColor={accentColor} />
        </div>

        {/* Top-right live elapsed timer & frame counter */}
        <div
          style={{
            position: "absolute",
            top: 24,
            right: 26,
            padding: "9px 18px",
            borderRadius: 999,
            backgroundColor: "rgba(9, 14, 24, 0.84)",
            border: "1.5px solid rgba(248, 250, 252, 0.24)",
            color: "#F8FAFC",
            fontSize: 20,
            fontWeight: 700,
            fontVariantNumeric: "tabular-nums",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          }}
        >
          {currentSec.toFixed(1)}s · {frame}f
        </div>
      </div>

      {/* 2. OPTIONAL RED ALERT STRIP (slides in cleanly between video & dashboard) */}
      {alertHeight > 0 && alertCue ? (
        <div
          style={{
            width,
            height: alertHeight,
            backgroundColor: "#DC2626",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            overflow: "hidden",
            flexShrink: 0,
          }}
        >
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: "50%",
              backgroundColor: "#FEF08A",
              boxShadow: "0 0 12px #FEF08A",
            }}
          />
          <span
            style={{
              color: "#FFFFFF",
              fontSize: 15,
              fontWeight: 800,
              letterSpacing: "0.12em",
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
            }}
          >
            {alertCue.text}
          </span>
        </div>
      ) : null}

      {/* 3. BOTTOM ~58%: High-legibility white `#FFFFFF` dashboard */}
      <div
        style={{
          flex: 1,
          backgroundColor: "#FFFFFF",
          padding: "20px 28px 0 28px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          overflow: "hidden",
        }}
      >
        {/* Header: bold title + uppercase subtitle + timer pill & watermark safely above scrub bar */}
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 5, minWidth: 0 }}>
            <h1
              style={{
                margin: 0,
                color: "#0F172A",
                fontSize: 38,
                fontWeight: 900,
                letterSpacing: "-0.028em",
                lineHeight: 1.08,
              }}
            >
              {cues.title || "What would each AI do?"}
            </h1>
            <span
              style={{
                color: "#475569",
                fontSize: 16,
                fontWeight: 700,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {activeHeadline}
            </span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6, flexShrink: 0 }}>
            <div
              style={{
                padding: "7px 14px",
                borderRadius: 10,
                border: "2px solid #CBD5E1",
                backgroundColor: "#F8FAFC",
                color: "#0F172A",
                fontSize: 18,
                fontWeight: 800,
                fontVariantNumeric: "tabular-nums",
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                whiteSpace: "nowrap",
              }}
            >
              {currentSec.toFixed(1)}s / {totalSec.toFixed(1)}s
            </div>
            <Watermark
              label={cues.watermark || "X @mujebolnedo"}
              variant="light"
              style={{ fontSize: 19, fontWeight: 800, color: "#0F172A" }}
            />
          </div>
        </div>

        {/* 4 stacked, full-width AI rows with large crisp PC/mobile typography */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 12, flex: 1, justifyContent: "center" }}>
          {tracks.map((track, idx) => {
            const activeLine =
              track.lines.find((l) => currentSec >= l.startSec && currentSec <= l.endSec) ??
              track.lines[track.lines.length - 1];
            const prevLineIdx = activeLine ? track.lines.indexOf(activeLine) - 1 : -1;
            const prevPct = prevLineIdx >= 0 ? (track.lines[prevLineIdx]?.pct ?? 40) : 25;
            const targetPct = activeLine?.pct ?? 65;

            const lineStartFrame = activeLine ? Math.round(activeLine.startSec * fps) : 0;
            const countedPct = Math.round(
              interpolate(frame, [lineStartFrame, lineStartFrame + 18], [prevPct, targetPct], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              })
            );

            const actionLabel = activeLine?.action || "ANALYZE";
            const quoteText = activeLine?.text || "";

            return (
              <div
                key={track.name}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 18,
                  padding: "14px 20px",
                  borderRadius: 16,
                  backgroundColor: "#F8FAFC",
                  border: "1.5px solid #CBD5E1",
                  boxShadow: "0 2px 10px rgba(15, 23, 42, 0.04)",
                }}
              >
                {/* Left content stack */}
                <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <div
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 10,
                        backgroundColor: `${track.color}18`,
                        border: `1.5px solid ${track.color}45`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      <TrackIcon index={idx} color={track.color} />
                    </div>

                    <span style={{ color: "#0F172A", fontSize: 27, fontWeight: 800, letterSpacing: "-0.02em" }}>
                      {track.name}
                    </span>

                    <span
                      style={{
                        padding: "5px 13px",
                        borderRadius: 999,
                        backgroundColor: track.color,
                        color: "#FFFFFF",
                        fontSize: 14,
                        fontWeight: 800,
                        letterSpacing: "0.07em",
                        fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {actionLabel}
                    </span>

                    <span
                      style={{
                        marginLeft: "auto",
                        color: track.color,
                        fontSize: 32,
                        fontWeight: 900,
                        fontVariantNumeric: "tabular-nums",
                        fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                      }}
                    >
                      {countedPct}%
                    </span>
                  </div>

                  <p
                    style={{
                      margin: 0,
                      color: "#1E293B",
                      fontSize: 22,
                      fontWeight: 600,
                      lineHeight: 1.24,
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {quoteText}
                  </p>
                </div>

                {/* Right mini sparkline chart */}
                <MiniSparkline
                  color={track.color}
                  pct={countedPct}
                  label={metricLabel}
                  frame={frame}
                  trackIdx={idx}
                />
              </div>
            );
          })}
        </div>

        {/* Safe ~115px bottom empty zone so X's PC & mobile player scrub bar never covers ANY text or watermark */}
        <div style={{ height: 115, flexShrink: 0 }} />
      </div>
    </AbsoluteFill>
  );
};
