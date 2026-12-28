/**
 * src/templates/FaceAudioHUD.tsx
 * ==============================
 * Remotion template for the `face-audio` preset.
 *
 * Layers (back to front):
 *   1. Source video (or a calm placeholder backdrop when `videoSrc` is empty).
 *   2. Soft dark vignette so white/colored readouts stay gentle on the eyes and legible.
 *   3. SVG overlay with corner brackets, circular mouth reticle, and optional
 *      subtle hand-to-mouth distance line when a hand is in frame.
 *   4. Top-left metric bars: Eye Openness %, Mouth Openness %, Hand-to-Mouth distance.
 *   5. Top-right status pill + live timestamp & frame counter.
 *   6. Bottom-left scrolling mel spectrogram with live vocal pitch (Hz).
 *   7. Bottom typewriter subtitle driven by `src/data/cues.json`.
 *
 * Where to customize:
 *   - Swap colors or subtitle copy directly in `src/data/cues.json`.
 *   - Adjust card positions/spacing in the `padding` and `style` blocks below.
 */

import React from "react";
import { AbsoluteFill, OffthreadVideo, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { MetricBar, StatusPill } from "../components/MetricBadge";
import { CornerReticle, MouthReticle } from "../components/Reticle";
import { SpectrogramPanel } from "../components/SpectrogramPanel";
import type { CuesData, TelemetryData } from "../components/TelemetryTypes";
import { TypewriterCaption } from "../components/TypewriterCaption";
import { Watermark } from "../components/Watermark";

type FaceAudioHUDProps = {
  telemetry: TelemetryData;
  cues: CuesData;
};

export const FaceAudioHUD: React.FC<FaceAudioHUDProps> = ({ telemetry, cues }) => {
  const frame = useCurrentFrame();
  const { width, height, fps, durationInFrames } = useVideoConfig();

  const accentColor = cues.accentColor || "#38BDF8";
  const currentSec = frame / Math.max(1, fps);
  const progress = Math.min(1, frame / Math.max(1, durationInFrames - 1));

  // Grab the nearest telemetry frame (safe even if counts differ slightly)
  const frameIdx = Math.min(telemetry.frames.length - 1, Math.max(0, frame));
  const data = telemetry.frames[frameIdx];

  const mouthCx = data?.mouthCenter ? data.mouthCenter.x * width : width * 0.5;
  const mouthCy = data?.mouthCenter ? data.mouthCenter.y * height : height * 0.54;
  const mouthRadius = (data?.mouthRadius ?? 0.06) * width;

  const hasHand = Boolean(data?.handPoint && data?.mouthCenter);
  const handX = data?.handPoint ? data.handPoint.x * width : 0;
  const handY = data?.handPoint ? data.handPoint.y * height : 0;

  return (
    <AbsoluteFill style={{ backgroundColor: "#0B1120", overflow: "hidden" }}>
      {/* 1. Video layer (or calm dark placeholder before the first clip is run) */}
      {telemetry.meta.videoSrc ? (
        <OffthreadVideo
          src={staticFile(telemetry.meta.videoSrc)}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      ) : (
        <AbsoluteFill
          style={{
            background:
              "radial-gradient(circle at 50% 42%, rgba(30, 58, 95, 0.72) 0%, rgba(11, 17, 32, 1) 70%)",
          }}
        />
      )}

      {/* 2. Subtle edge vignette for crisp text readability */}
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(180deg, rgba(6,10,20,0.52) 0%, rgba(6,10,20,0.06) 30%, rgba(6,10,20,0.08) 65%, rgba(6,10,20,0.68) 100%)",
          pointerEvents: "none",
        }}
      />

      {/* 3. SVG tracking overlay (corner frame, mouth reticle, optional hand-to-mouth line) */}
      <svg
        width={width}
        height={height}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <CornerReticle
          x={28}
          y={28}
          width={width - 56}
          height={height - 56}
          color="rgba(248, 250, 252, 0.35)"
        />

        {hasHand ? (
          <g>
            <line
              x1={mouthCx}
              y1={mouthCy}
              x2={handX}
              y2={handY}
              stroke={accentColor}
              strokeWidth={1.75}
              strokeDasharray="5 5"
              strokeOpacity={0.78}
            />
            <circle cx={handX} cy={handY} r={5} fill={accentColor} fillOpacity={0.9} />
          </g>
        ) : null}

        <MouthReticle
          cx={mouthCx}
          cy={mouthCy}
          radius={mouthRadius}
          color={accentColor}
          label={data?.faceDetected ? `MOUTH ${Math.round(data.mouthOpenPct)}%` : "SEARCHING"}
          opacity={data?.faceDetected ? 0.95 : 0.35}
          frame={frame}
        />
      </svg>

      {/* 4. Top-left live expression & hand-to-mouth bars */}
      <div
        style={{
          position: "absolute",
          top: 44,
          left: 48,
          display: "flex",
          flexDirection: "column",
          gap: 14,
          padding: "16px 18px",
          borderRadius: 14,
          backgroundColor: "rgba(9, 14, 24, 0.72)",
          border: "1px solid rgba(248, 250, 252, 0.14)",
          backdropFilter: "blur(8px)",
        }}
      >
        <div
          style={{
            color: "#F8FAFC",
            fontSize: 12,
            fontWeight: 700,
            letterSpacing: "0.1em",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
            opacity: 0.9,
          }}
        >
          {cues.title}
        </div>
        <MetricBar
          label="EYE OPENNESS"
          value={data?.eyeOpenPct ?? 0}
          accentColor={accentColor}
        />
        <MetricBar
          label="MOUTH OPENNESS"
          value={data?.mouthOpenPct ?? 0}
          accentColor="#FBBF24"
        />
        <MetricBar
          label="HAND TO MOUTH"
          value={data?.handToMouthPct ?? null}
          accentColor="#34D399"
        />
      </div>

      {/* 5. Top-right status pill and live frame timer */}
      <div
        style={{
          position: "absolute",
          top: 44,
          right: 48,
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-end",
          gap: 8,
        }}
      >
        <StatusPill label={cues.badgeLabel} accentColor={accentColor} />
        <div
          style={{
            padding: "6px 12px",
            borderRadius: 8,
            backgroundColor: "rgba(9, 14, 24, 0.72)",
            border: "1px solid rgba(248, 250, 252, 0.12)",
            color: "#F8FAFC",
            fontSize: 13,
            fontWeight: 600,
            fontVariantNumeric: "tabular-nums",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          }}
        >
          {currentSec.toFixed(2)}s / {frame} frames
        </div>
      </div>

      {/* 6. Bottom row: scrolling spectrogram + typewriter subtitle */}
      <div
        style={{
          position: "absolute",
          left: 48,
          right: 48,
          bottom: 44,
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: 24,
        }}
      >
        <SpectrogramPanel
          spectrogram={telemetry.spectrogram}
          progress={progress}
          pitchHz={data?.pitchHz ?? null}
          accentColor={accentColor}
        />

        <TypewriterCaption
          cues={cues.subtitles ?? []}
          currentSec={currentSec}
          accentColor={accentColor}
        />
      </div>

      {/* Subtle creator watermark tucked cleanly in bottom-right corner */}
      <Watermark
        variant="dark"
        style={{ position: "absolute", right: 48, bottom: 16 }}
      />
    </AbsoluteFill>
  );
};
