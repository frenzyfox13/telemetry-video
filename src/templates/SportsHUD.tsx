/**
 * src/templates/SportsHUD.tsx
 * ===========================
 * Remotion template for the `sports` preset (WWE / action breakdown style).
 *
 * Layers (back to front):
 *   1. Base `<OffthreadVideo>` preserving original audio on playback.
 *   2. Soft edge vignette for crisp overlay legibility.
 *   3. Dynamic SVG tracking layer (only drawn when `poseDetected` is true so
 *      wide/scoped shots never show floating or offset boxes!):
 *        - Corner tracking brackets following the subject's bounding box
 *        - Circular callout ring on the tracked key joint
 *        - Smooth curved motion arc trail fading behind recent frames
 *   4. Top-left phase pill (`FRAME BY FRAME`, `OVERWATCH | LIVE`, `REPLAY | 1x`)
 *   5. Top-right live elapsed timer & frame counter (`0.37 s · 11 frames`)
 *   6. Bottom HUD: crisp headline cue bar + 4 color-coded animated SVG waveform
 *      commentary tracks (`Astra 6.3`, `Opus 5.6`, `Grok`, `DeepSeek`) with
 *      typewriter reaction lines synced to each beat from `src/data/cues.json`.
 *
 * Where to customize:
 *   - Edit `headline` and `commentary` inside `src/data/cues.json`.
 */

import React from "react";
import { AbsoluteFill, OffthreadVideo, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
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
}

export interface CommentaryTrack {
  name: string;
  color: string;
  lines: CommentaryLine[];
}

type SportsHUDProps = {
  telemetry: SportsTelemetryData;
  cues: CuesData & {
    tracks?: string[];
    commentary?: CommentaryTrack[];
  };
};

const DEFAULT_TRACKS: CommentaryTrack[] = [
  { name: "Astra 6.3", color: "#F59E0B", lines: [] },
  { name: "Opus 5.6", color: "#38BDF8", lines: [] },
  { name: "Grok", color: "#34D399", lines: [] },
  { name: "DeepSeek", color: "#F472B6", lines: [] },
];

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

  const tracks = cues.commentary && cues.commentary.length >= 4 ? cues.commentary.slice(0, 4) : DEFAULT_TRACKS;
  const poseVisible = Boolean(data?.poseDetected);

  const trailPoints = data?.trail ?? [];
  const trailPath =
    poseVisible && trailPoints.length > 1
      ? trailPoints
        .map((pt, i) => `${i === 0 ? "M" : "L"} ${(pt.x * width).toFixed(1)} ${(pt.y * height).toFixed(1)}`)
        .join(" ")
      : "";

  const boxX = (data?.box?.x ?? 0.3) * width;
  const boxY = (data?.box?.y ?? 0.14) * height;
  const boxW = (data?.box?.w ?? 0.3) * width;
  // Keep bottom corner brackets cleanly above the headline + 4-track commentary bar
  const maxBoxBottom = height * 0.77;
  const boxH = Math.max(40, Math.min((data?.box?.h ?? 0.65) * height, maxBoxBottom - boxY));
  const calloutX = (data?.callout?.x ?? 0.5) * width;
  const calloutY = (data?.callout?.y ?? 0.45) * height;
  const vel = data?.velocity ?? 0.3;

  // Responsive scale so HUD proportions feel identical at 1280x720 and 1920x1080
  const uiScale = width / 1280;

  const activeHeadline =
    cues.headlines?.find((h) => currentSec >= h.startSec && currentSec <= h.endSec)?.text ??
    cues.headline ??
    "";

  return (
    <AbsoluteFill style={{ backgroundColor: "#090D16", overflow: "hidden" }}>
      {/* 1. Base video layer (unmuted so original audio plays cleanly) */}
      {telemetry.meta?.videoSrc ? (
        <OffthreadVideo
          src={staticFile(telemetry.meta.videoSrc)}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      ) : null}

      {/* 2. Subtle edge vignette */}
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(180deg, rgba(6,10,20,0.46) 0%, rgba(6,10,20,0.03) 26%, rgba(6,10,20,0.08) 62%, rgba(6,10,20,0.84) 100%)",
          pointerEvents: "none",
        }}
      />

      {/* 3. Dynamic SVG overlay (only visible when pose is actively detected) */}
      {poseVisible ? (
        <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
          <CornerReticle
            x={boxX}
            y={boxY}
            width={boxW}
            height={boxH}
            color={accentColor}
            cornerLength={28 * uiScale}
            strokeWidth={2.6 * uiScale}
          />

          {trailPath ? (
            <path
              d={trailPath}
              fill="none"
              stroke={accentColor}
              strokeWidth={3.5 * uiScale}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeOpacity={0.82}
            />
          ) : null}

          <g transform={`translate(${calloutX}, ${calloutY})`}>
            <circle
              cx={0}
              cy={0}
              r={18 * uiScale}
              fill="rgba(245, 158, 11, 0.16)"
              stroke={accentColor}
              strokeWidth={2.2 * uiScale}
            />
            <circle cx={0} cy={0} r={4 * uiScale} fill="#FFFFFF" />
          </g>
        </svg>
      ) : null}

      {/* 4. Top-left phase pill */}
      <div style={{ position: "absolute", top: 28 * uiScale, left: 32 * uiScale, transform: `scale(${uiScale})`, transformOrigin: "top left" }}>
        <StatusPill label={phaseLabel} accentColor={accentColor} />
      </div>

      {/* 5. Top-right live elapsed timer & frame counter */}
      <div
        style={{
          position: "absolute",
          top: 28 * uiScale,
          right: 32 * uiScale,
          padding: `${7 * uiScale}px ${15 * uiScale}px`,
          borderRadius: 999,
          backgroundColor: "rgba(9, 14, 24, 0.8)",
          border: "1px solid rgba(248, 250, 252, 0.18)",
          color: "#F8FAFC",
          fontSize: 13 * uiScale,
          fontWeight: 600,
          fontVariantNumeric: "tabular-nums",
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        }}
      >
        {currentSec.toFixed(2)} s · {frame} frames
      </div>

      {/* 6. Bottom HUD: headline cue bar + 4 animated SVG waveform commentary tracks */}
      <div
        style={{
          position: "absolute",
          left: 32 * uiScale,
          right: 32 * uiScale,
          bottom: 24 * uiScale,
          display: "flex",
          flexDirection: "column",
          gap: 10 * uiScale,
        }}
      >
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12 }}>
          {activeHeadline ? (
            <div
              style={{
                padding: `${9 * uiScale}px ${16 * uiScale}px`,
                borderRadius: 10 * uiScale,
                backgroundColor: "rgba(9, 14, 24, 0.82)",
                border: "1px solid rgba(248, 250, 252, 0.16)",
                color: "#F8FAFC",
                fontSize: 17 * uiScale,
                fontWeight: 600,
                letterSpacing: "-0.01em",
                fontFamily: "ui-sans-serif, system-ui, -apple-system, sans-serif",
              }}
            >
              {activeHeadline}
            </div>
          ) : (
            <div />
          )}

          <Watermark
            variant="dark"
            style={{ fontSize: 11 * uiScale, paddingBottom: 4 * uiScale, paddingRight: 4 * uiScale }}
          />
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
            gap: 10 * uiScale,
          }}
        >
          {tracks.map((track, trackIdx) => {
            const activeLine =
              track.lines.find((l) => currentSec >= l.startSec && currentSec <= l.endSec) ??
              track.lines[track.lines.length - 1];
            let shownText = "";
            if (activeLine) {
              const dur = Math.max(0.4, activeLine.endSec - activeLine.startSec);
              const elapsed = Math.max(0, currentSec - activeLine.startSec);
              const frac = Math.min(1, elapsed / (dur * 0.45));
              shownText = activeLine.text.slice(0, Math.max(1, Math.floor(activeLine.text.length * frac)));
            }

            const barCount = 16;
            return (
              <div
                key={track.name}
                style={{
                  padding: `${9 * uiScale}px ${12 * uiScale}px`,
                  borderRadius: 10 * uiScale,
                  backgroundColor: "rgba(9, 14, 24, 0.82)",
                  border: "1px solid rgba(248, 250, 252, 0.14)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 6 * uiScale,
                  minHeight: 78 * uiScale,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <span
                    style={{
                      color: track.color,
                      fontSize: 11 * uiScale,
                      fontWeight: 700,
                      letterSpacing: "0.06em",
                      fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {track.name}
                  </span>

                  <svg width={88 * uiScale} height={18 * uiScale} viewBox="0 0 128 22" preserveAspectRatio="none">
                    {Array.from({ length: barCount }).map((_, b) => {
                      const phase = frame * 0.24 + trackIdx * 1.4 + b * 0.55;
                      const energy = 0.25 + Math.abs(Math.sin(phase)) * (0.45 + vel * 0.55);
                      const barH = Math.max(3, energy * 20);
                      return (
                        <rect
                          key={b}
                          x={b * 8}
                          y={(22 - barH) * 0.5}
                          width={5}
                          height={barH}
                          rx={2.5}
                          fill={track.color}
                          fillOpacity={0.9}
                        />
                      );
                    })}
                  </svg>
                </div>

                <span
                  style={{
                    color: "rgba(241, 245, 249, 0.94)",
                    fontSize: 11.5 * uiScale,
                    lineHeight: 1.32,
                    fontFamily: "ui-sans-serif, system-ui, -apple-system, sans-serif",
                    overflow: "hidden",
                    display: "-webkit-box",
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: "vertical",
                  }}
                >
                  {shownText}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
