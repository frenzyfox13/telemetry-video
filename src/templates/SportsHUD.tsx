/**
 * src/templates/SportsHUD.tsx
 * ===========================
 * Remotion template for the `sports` preset (frame-by-frame motion breakdown).
 *
 * Layers (back to front):
 *   1. Base `<OffthreadVideo>` with a gentle edge vignette so overlays stay crisp.
 *   2. Dynamic SVG tracking layer:
 *        - Corner tracking brackets following the athlete's bounding box
 *        - Circular callout ring on the tracked key joint (e.g. lead wrist/hand)
 *        - Smooth curved motion arc trail fading behind recent frames
 *   3. Top-left phase pill (`FRAME BY FRAME`, `REPLAY | 1x`)
 *   4. Top-right live elapsed timer & frame counter (e.g. `0.37 s · 11 frames`)
 *   5. Bottom HUD: headline cue bar + 4 color-coded animated SVG waveform commentary tracks
 *
 * Where to customize:
 *   - Edit `headline` and `tracks` inside `src/data/cues.json`.
 *   - Adjust `TRACK_COLORS` below to change the 4 waveform track hues.
 */

import React from "react";
import { AbsoluteFill, OffthreadVideo, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { StatusPill } from "../components/MetricBadge";
import { CornerReticle } from "../components/Reticle";
import type { CuesData, NormalizedPoint, VideoMeta } from "../components/TelemetryTypes";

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

type SportsHUDProps = {
  telemetry: SportsTelemetryData;
  cues: CuesData & { tracks?: string[] };
};

const TRACK_COLORS = ["#F59E0B", "#38BDF8", "#34D399", "#F472B6"];

export const SportsHUD: React.FC<SportsHUDProps> = ({ telemetry, cues }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();

  const accentColor = cues.accentColor || "#F59E0B";
  const currentSec = frame / Math.max(1, fps);
  const safeFrames = telemetry.frames ?? [];
  const safeSegments = telemetry.segments ?? [];
  const frameIdx = Math.min(Math.max(0, frame), Math.max(0, safeFrames.length - 1));
  const data = safeFrames[frameIdx];

  const activeSegment =
    safeSegments.find((s) => currentSec >= s.startSec && currentSec <= s.endSec) ??
    safeSegments[0];
  const phaseLabel = activeSegment?.label ?? "FRAME BY FRAME";

  const trackLabels = cues.tracks ?? ["POSTURE", "TIMING", "VELOCITY", "RELEASE"];
  const trailPoints = data?.trail ?? [];
  const trailPath =
    trailPoints.length > 1
      ? trailPoints
          .map((pt, i) => `${i === 0 ? "M" : "L"} ${(pt.x * width).toFixed(1)} ${(pt.y * height).toFixed(1)}`)
          .join(" ")
      : "";

  const boxX = (data?.box?.x ?? 0.3) * width;
  const boxY = (data?.box?.y ?? 0.14) * height;
  const boxW = (data?.box?.w ?? 0.4) * width;
  const boxH = (data?.box?.h ?? 0.72) * height;
  const calloutX = (data?.callout?.x ?? 0.5) * width;
  const calloutY = (data?.callout?.y ?? 0.45) * height;
  const vel = data?.velocity ?? 0.35;

  return (
    <AbsoluteFill style={{ backgroundColor: "#090D16", overflow: "hidden" }}>
      {/* 1. Base video layer */}
      {telemetry.meta?.videoSrc ? (
        <OffthreadVideo
          src={staticFile(telemetry.meta.videoSrc)}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      ) : (
        <AbsoluteFill
          style={{
            background: "radial-gradient(circle at 50% 42%, rgba(30, 41, 59, 0.85) 0%, rgba(9, 13, 22, 1) 70%)",
          }}
        />
      )}

      {/* Subtle edge vignette */}
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(180deg, rgba(6,10,20,0.48) 0%, rgba(6,10,20,0.04) 30%, rgba(6,10,20,0.12) 60%, rgba(6,10,20,0.78) 100%)",
          pointerEvents: "none",
        }}
      />

      {/* 2. Dynamic SVG overlay: corner tracking brackets, arc trail, circular callout */}
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <CornerReticle x={boxX} y={boxY} width={boxW} height={boxH} color={accentColor} cornerLength={26} strokeWidth={2.5} />

        {trailPath ? (
          <path
            d={trailPath}
            fill="none"
            stroke={accentColor}
            strokeWidth={3.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity={0.78}
          />
        ) : null}

        <g transform={`translate(${calloutX}, ${calloutY})`}>
          <circle cx={0} cy={0} r={18} fill="rgba(245, 158, 11, 0.14)" stroke={accentColor} strokeWidth={2.2} />
          <circle cx={0} cy={0} r={4} fill="#FFFFFF" />
        </g>
      </svg>

      {/* 3. Top-left phase pill */}
      <div style={{ position: "absolute", top: 32, left: 36 }}>
        <StatusPill label={phaseLabel} accentColor={accentColor} />
      </div>

      {/* 4. Top-right live elapsed timer & frame counter */}
      <div
        style={{
          position: "absolute",
          top: 32,
          right: 36,
          padding: "7px 14px",
          borderRadius: 999,
          backgroundColor: "rgba(9, 14, 24, 0.78)",
          border: "1px solid rgba(248, 250, 252, 0.16)",
          color: "#F8FAFC",
          fontSize: 13,
          fontWeight: 600,
          fontVariantNumeric: "tabular-nums",
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        }}
      >
        {currentSec.toFixed(2)} s · {frame} frames
      </div>

      {/* 5. Bottom HUD: headline cue bar + 4 animated SVG waveform commentary tracks */}
      <div
        style={{
          position: "absolute",
          left: 36,
          right: 36,
          bottom: 28,
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        {cues.headline ? (
          <div
            style={{
              alignSelf: "flex-start",
              padding: "10px 16px",
              borderRadius: 12,
              backgroundColor: "rgba(9, 14, 24, 0.8)",
              border: "1px solid rgba(248, 250, 252, 0.16)",
              color: "#F8FAFC",
              fontSize: 18,
              fontWeight: 600,
              letterSpacing: "-0.01em",
            }}
          >
            {cues.headline}
          </div>
        ) : null}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
            gap: 10,
          }}
        >
          {trackLabels.slice(0, 4).map((label, trackIdx) => {
            const color = TRACK_COLORS[trackIdx % TRACK_COLORS.length];
            const barCount = 16;
            return (
              <div
                key={label}
                style={{
                  padding: "8px 12px",
                  borderRadius: 10,
                  backgroundColor: "rgba(9, 14, 24, 0.78)",
                  border: "1px solid rgba(248, 250, 252, 0.12)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                }}
              >
                <span
                  style={{
                    color,
                    fontSize: 10,
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                  }}
                >
                  {label}
                </span>
                <svg width="100%" height={22} viewBox="0 0 128 22" preserveAspectRatio="none">
                  {Array.from({ length: barCount }).map((_, b) => {
                    const phase = frame * 0.22 + trackIdx * 1.4 + b * 0.55;
                    const energy = 0.28 + Math.abs(Math.sin(phase)) * (0.4 + vel * 0.6);
                    const barH = Math.max(3, energy * 20);
                    return (
                      <rect
                        key={b}
                        x={b * 8}
                        y={(22 - barH) * 0.5}
                        width={5}
                        height={barH}
                        rx={2.5}
                        fill={color}
                        fillOpacity={0.85}
                      />
                    );
                  })}
                </svg>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

