/**
 * src/templates/GazeHUD.tsx
 * =========================
 * Light-mode editorial card layout for the `gaze` preset (1080 × 960 canvas).
 *
 * Structure:
 *   - Soft cool off-white canvas (`#F2F4F3`) with rounded white cards (`#FFFFFF`, radius 18px)
 *   1. Top Video Card:
 *        - Full-bleed rounded video playback (`▶ 1x` -> `◄◄ Rewind` -> `⅓x`)
 *        - Top-left dark translucent speed pill
 *        - Optional bottom-left source credit pill (from `cues.json`)
 *        - Bottom-right subtle dark `SIMULATED SIGHTLINE` pill
 *        - Clean white sightline ray connecting the tracked eye dot to a circular crosshair reticle
 *   2. Middle Split Dashboard (2 equal-height white cards):
 *        - Left (~36%): `Eye detail` + gray `3.0x` pill, zoomed eye-crop video with subtle iris crosshair
 *        - Right (~64%): `Eye movement` + inline legend (`● Horizontal` blue, `● Vertical` orange)
 *   3. Bottom Filmstrip Scrubber Bar:
 *        - Play/pause/step icons + live timestamp on the left
 *        - Center thumbnail filmstrip with crisp moving playhead
 *        - Right side frame counter (`F 015 / 128`)
 *
 * Where to customize:
 *   - Edit `sourceLabel` in `src/data/cues.json` to change or hide the bottom-left credit pill.
 *   - Adjust card padding, gap, or shadow intensity right below.
 */

import React from "react";
import { AbsoluteFill, OffthreadVideo, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { FilmstripScrubber } from "../components/FilmstripScrubber";
import { LineChart } from "../components/LineChart";
import type { CuesData, GazeTelemetryData } from "../components/TelemetryTypes";
import { Watermark } from "../components/Watermark";

type GazeHUDProps = {
  telemetry: GazeTelemetryData;
  cues: CuesData;
};

/** Format speed pill label with crisp Unicode icons matching the editorial layout */
function formatSpeedPill(label: string): string {
  const lower = label.toLowerCase();
  if (lower.includes("rewind")) return "◄◄ Rewind";
  if (lower.includes("1/3") || lower.includes("⅓")) return "⅓x";
  return `▶ ${label}`;
}

export const GazeHUD: React.FC<GazeHUDProps> = ({ telemetry, cues }) => {
  const frame = useCurrentFrame();
  const { width, height, fps, durationInFrames } = useVideoConfig();

  const currentSec = frame / Math.max(1, fps);
  const safeFrames = telemetry.frames ?? [];
  const safeSegments = telemetry.segments ?? [];
  const frameIdx = Math.min(Math.max(0, frame), Math.max(0, safeFrames.length - 1));
  const data = safeFrames[frameIdx];

  const activeSegment =
    safeSegments.find((s) => currentSec >= s.startSec && currentSec <= s.endSec) ??
    safeSegments[0];
  const speedPillText = formatSpeedPill(activeSegment?.label ?? "1x");

  // Use the Phase-1 source index so timestamp, filmstrip, and chart visibly SCRUB BACKWARD during Rewind
  const horizontalSeries = telemetry.chartHorizontal ?? safeFrames.map((f) => f.gazeX ?? 0);
  const verticalSeries = telemetry.chartVertical ?? safeFrames.map((f) => f.gazeY ?? 0);
  const timelineTotalFrames = telemetry.chartTotalFrames ?? durationInFrames;
  const playheadFrame = data?.sourceFrame ?? frame;
  const playheadSec = data?.sourceTimeSec ?? currentSec;

  // Layout geometry tuned for 1080 × 960 with the video card flush edge-to-edge (no dark bars)
  const padOuter = 24;
  const gap = 16;
  const innerW = width - padOuter * 2;
  const scrubberH = 74;
  const srcAspect = Math.max(0.2, (telemetry.meta?.width || 16) / Math.max(1, telemetry.meta?.height || 9));
  const videoCardH = Math.min(540, Math.round(innerW / srcAspect));
  const middleH = height - padOuter * 2 - videoCardH - scrubberH - gap * 2;

  // Map normalized landmark coordinates onto the exact edge-to-edge video rectangle
  const videoW = innerW;
  const videoH = videoCardH;
  const videoX = 0;
  const videoY = 0;

  const eyeX = videoX + (data?.eyeCenter?.x ?? 0.5) * videoW;
  const eyeY = videoY + (data?.eyeCenter?.y ?? 0.3) * videoH;
  const targetX = videoX + (data?.targetPoint?.x ?? 0.5) * videoW;
  const targetY = videoY + (data?.targetPoint?.y ?? 0.3) * videoH;

  const leftCardW = Math.round(innerW * 0.36);
  const rightCardW = innerW - leftCardW - gap;
  const eyeHeaderH = 48;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#F2F4F3",
        padding: padOuter,
        display: "flex",
        flexDirection: "column",
        gap,
        fontFamily: "ui-sans-serif, system-ui, -apple-system, sans-serif",
      }}
    >
      {/* 1. Top rounded video card */}
      <div
        style={{
          position: "relative",
          width: innerW,
          height: videoCardH,
          borderRadius: 18,
          overflow: "hidden",
          backgroundColor: "#0F172A",
          border: "1px solid rgba(15, 23, 42, 0.08)",
          boxShadow: "0 10px 30px rgba(15, 23, 42, 0.08)",
        }}
      >
        {telemetry.meta?.videoSrc ? (
          <OffthreadVideo
            src={staticFile(telemetry.meta.videoSrc)}
            style={{
              position: "absolute",
              left: videoX,
              top: videoY,
              width: videoW,
              height: videoH,
              objectFit: "cover",
            }}
          />
        ) : null}

        {/* Clean white sightline ray + circular crosshair reticle */}
        <svg width={innerW} height={videoCardH} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
          {data?.faceDetected ? (
            <g>
              {/* Soft dark halo underneath white ray for crisp visibility on bright backgrounds */}
              <line
                x1={eyeX}
                y1={eyeY}
                x2={targetX}
                y2={targetY}
                stroke="rgba(15, 23, 42, 0.35)"
                strokeWidth={4.5}
                strokeLinecap="round"
              />
              <line
                x1={eyeX}
                y1={eyeY}
                x2={targetX}
                y2={targetY}
                stroke="#FFFFFF"
                strokeWidth={2}
                strokeLinecap="round"
              />

              {/* Small solid dot on the tracked eye */}
              <circle cx={eyeX} cy={eyeY} r={4.5} fill="#FFFFFF" stroke="rgba(15, 23, 42, 0.45)" strokeWidth={1.2} />

              {/* Circular crosshair reticle at the target point */}
              <g transform={`translate(${targetX}, ${targetY})`}>
                <circle cx={0} cy={0} r={16} fill="rgba(255,255,255,0.08)" stroke="rgba(15,23,42,0.35)" strokeWidth={3.5} />
                <circle cx={0} cy={0} r={16} fill="none" stroke="#FFFFFF" strokeWidth={1.8} />
                <circle cx={0} cy={0} r={3} fill="#FFFFFF" />
                <line x1={-22} y1={0} x2={-11} y2={0} stroke="#FFFFFF" strokeWidth={1.6} />
                <line x1={11} y1={0} x2={22} y2={0} stroke="#FFFFFF" strokeWidth={1.6} />
                <line x1={0} y1={-22} x2={0} y2={-11} stroke="#FFFFFF" strokeWidth={1.6} />
                <line x1={0} y1={11} x2={0} y2={22} stroke="#FFFFFF" strokeWidth={1.6} />
              </g>
            </g>
          ) : null}
        </svg>

        {/* Top-left dark translucent speed pill */}
        <div
          style={{
            position: "absolute",
            top: 16,
            left: 16,
            padding: "7px 14px",
            borderRadius: 999,
            backgroundColor: "rgba(15, 23, 42, 0.72)",
            backdropFilter: "blur(8px)",
            color: "#FFFFFF",
            fontSize: 14,
            fontWeight: 600,
            letterSpacing: "0.02em",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {speedPillText}
        </div>

        {/* Optional bottom-left subtle source label pill */}
        {cues.sourceLabel ? (
          <div
            style={{
              position: "absolute",
              bottom: 14,
              left: 16,
              padding: "5px 11px",
              borderRadius: 999,
              backgroundColor: "rgba(15, 23, 42, 0.62)",
              backdropFilter: "blur(6px)",
              color: "rgba(255, 255, 255, 0.92)",
              fontSize: 11,
              fontWeight: 500,
              letterSpacing: "0.02em",
            }}
          >
            {cues.sourceLabel}
          </div>
        ) : null}

        {/* Bottom-right crisp, slightly larger simulated sightline pill */}
        <div
          style={{
            position: "absolute",
            bottom: 14,
            right: 16,
            padding: "7px 14px",
            borderRadius: 999,
            backgroundColor: "rgba(15, 23, 42, 0.84)",
            border: "1px solid rgba(255, 255, 255, 0.22)",
            backdropFilter: "blur(8px)",
            color: "#FFFFFF",
            fontSize: 12,
            fontWeight: 700,
            letterSpacing: "0.08em",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          }}
        >
          SIMULATED SIGHTLINE
        </div>
      </div>

      {/* 2. Middle split dashboard (2 equal-height white cards) */}
      <div style={{ display: "flex", gap, height: middleH }}>
        {/* Left (~36%): Eye detail 3.0x zoomed crop */}
        <div
          style={{
            width: leftCardW,
            height: middleH,
            borderRadius: 18,
            backgroundColor: "#FFFFFF",
            border: "1px solid rgba(15, 23, 42, 0.08)",
            boxShadow: "0 6px 24px rgba(15, 23, 42, 0.05)",
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div
            style={{
              height: eyeHeaderH,
              padding: "0 18px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              borderBottom: "1px solid rgba(15, 23, 42, 0.08)",
            }}
          >
            <span style={{ color: "#0F172A", fontSize: 16, fontWeight: 600, letterSpacing: "-0.01em" }}>
              Eye detail
            </span>
            <span
              style={{
                padding: "3px 9px",
                borderRadius: 999,
                backgroundColor: "#E2E8F0",
                color: "#334155",
                fontSize: 12,
                fontWeight: 600,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {(telemetry.eyeZoomFactor ?? 3).toFixed(1)}x
            </span>
          </div>

          <div style={{ position: "relative", flex: 1, backgroundColor: "#0F172A", overflow: "hidden" }}>
            {telemetry.eyeZoomSrc ? (
              <OffthreadVideo
                src={staticFile(telemetry.eyeZoomSrc)}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            ) : null}

            {/* Tracking dot/tick placed strictly on the tracked iris/pupil inside the crop */}
            {(() => {
              const eyeCropH = middleH - eyeHeaderH;
              const ix = (data?.irisInCrop?.x ?? 0.5) * leftCardW;
              const iy = (data?.irisInCrop?.y ?? 0.5) * eyeCropH;
              return (
                <svg
                  width={leftCardW}
                  height={eyeCropH}
                  style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
                >
                  <circle cx={ix} cy={iy} r={8} fill="none" stroke="rgba(15,23,42,0.45)" strokeWidth={3} />
                  <circle cx={ix} cy={iy} r={8} fill="none" stroke="#FFFFFF" strokeWidth={1.8} />
                  <circle cx={ix} cy={iy} r={2.5} fill="#FFFFFF" />
                  <line x1={ix - 16} y1={iy} x2={ix - 10} y2={iy} stroke="#FFFFFF" strokeWidth={1.4} />
                  <line x1={ix + 10} y1={iy} x2={ix + 16} y2={iy} stroke="#FFFFFF" strokeWidth={1.4} />
                  <line x1={ix} y1={iy - 16} x2={ix} y2={iy - 10} stroke="#FFFFFF" strokeWidth={1.4} />
                  <line x1={ix} y1={iy + 10} x2={ix} y2={iy + 16} stroke="#FFFFFF" strokeWidth={1.4} />
                </svg>
              );
            })()}
          </div>
        </div>

        {/* Right (~64%): Eye movement live line chart (scrubs backward during Rewind) */}
        <LineChart
          horizontal={horizontalSeries}
          vertical={verticalSeries}
          currentIndex={playheadFrame}
          width={rightCardW}
          height={middleH}
          title="Eye movement"
          horizontalLabel="Horizontal"
          verticalLabel="Vertical"
          horizontalColor="#2563EB"
          verticalColor="#F97316"
          variant="light"
        />
      </div>

      {/* 3. Bottom white rounded filmstrip scrubber bar (scrubs backward during Rewind) */}
      <FilmstripScrubber
        thumbnails={telemetry.thumbnails ?? []}
        currentFrame={playheadFrame}
        totalFrames={timelineTotalFrames}
        currentSec={playheadSec}
        accentColor="#2563EB"
        height={46}
      />

      {/* Subtle light-mode watermark tucked below the scrubber without overlapping anything */}
      <Watermark
        variant="light"
        style={{ position: "absolute", right: 28, bottom: 6 }}
      />
    </AbsoluteFill>
  );
};
