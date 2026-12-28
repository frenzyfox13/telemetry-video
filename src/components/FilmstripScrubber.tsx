/**
 * src/components/FilmstripScrubber.tsx
 * ====================================
 * Clean white rounded timeline scrubber bar for `GazeHUD`:
 *   - Left: minimal play/pause/step icons + live timestamp (`0.47s`)
 *   - Center: filmstrip of keyframe thumbnails with a crisp moving playhead line
 *   - Right: live frame counter (`F 015 / 128`)
 *
 * Where to customize:
 *   - Adjust `height` or `accentColor` to match another preset theme.
 */

import React from "react";
import { Img, staticFile } from "remotion";

interface FilmstripScrubberProps {
  thumbnails: string[];
  currentFrame: number;
  totalFrames: number;
  currentSec: number;
  accentColor?: string;
  height?: number;
}

export const FilmstripScrubber: React.FC<FilmstripScrubberProps> = ({
  thumbnails,
  currentFrame,
  totalFrames,
  currentSec,
  accentColor = "#2563EB",
  height = 46,
}) => {
  const safeTotal = Math.max(1, totalFrames);
  const progress = Math.min(1, Math.max(0, currentFrame / Math.max(1, safeTotal - 1)));
  const padDigits = Math.max(3, String(safeTotal).length);
  const frameLabel = `F ${String(currentFrame + 1).padStart(padDigits, "0")} / ${String(safeTotal).padStart(padDigits, "0")}`;

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 16,
        padding: "12px 18px",
        borderRadius: 18,
        backgroundColor: "#FFFFFF",
        border: "1px solid rgba(15, 23, 42, 0.08)",
        boxShadow: "0 6px 24px rgba(15, 23, 42, 0.05)",
      }}
    >
      {/* Left controls (play/step visual indicators) + live timestamp */}
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, color: "#334155" }}>
          {/* Step back */}
          <svg width={16} height={16} viewBox="0 0 24 24" fill="currentColor">
            <rect x="5" y="5" width="2.5" height="14" rx="1" />
            <path d="M18 5.5v13L9.5 12 18 5.5z" />
          </svg>
          {/* Play / Pause glyph */}
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: "50%",
              backgroundColor: "#0F172A",
              color: "#FFFFFF",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg width={13} height={13} viewBox="0 0 24 24" fill="currentColor">
              <path d="M7 4.5v15L20 12 7 4.5z" />
            </svg>
          </div>
          {/* Step forward */}
          <svg width={16} height={16} viewBox="0 0 24 24" fill="currentColor">
            <path d="M6 5.5v13L14.5 12 6 5.5z" />
            <rect x="16.5" y="5" width="2.5" height="14" rx="1" />
          </svg>
        </div>

        <span
          style={{
            minWidth: 56,
            color: "#0F172A",
            fontSize: 13,
            fontWeight: 600,
            fontVariantNumeric: "tabular-nums",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          }}
        >
          {currentSec.toFixed(2)}s
        </span>
      </div>

      {/* Center thumbnail strip with moving playhead line */}
      <div
        style={{
          position: "relative",
          flex: 1,
          height,
          borderRadius: 10,
          overflow: "hidden",
          display: "flex",
          backgroundColor: "#E2E8F0",
          border: "1px solid rgba(15, 23, 42, 0.08)",
        }}
      >
        {thumbnails.length > 0 ? (
          thumbnails.map((src, idx) => (
            <Img
              key={src}
              src={staticFile(src)}
              style={{
                flex: 1,
                height: "100%",
                objectFit: "cover",
                borderRight: idx < thumbnails.length - 1 ? "1px solid rgba(255,255,255,0.55)" : "none",
              }}
            />
          ))
        ) : (
          <div style={{ flex: 1, backgroundColor: "#E2E8F0" }} />
        )}

        {/* Crisp moving playhead line */}
        <div
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: `${(progress * 100).toFixed(2)}%`,
            width: 3,
            marginLeft: -1.5,
            backgroundColor: "#FFFFFF",
            boxShadow: `0 0 0 1px rgba(15,23,42,0.45), 0 0 10px ${accentColor}88`,
          }}
        />
      </div>

      {/* Right side live frame counter */}
      <span
        style={{
          minWidth: 108,
          textAlign: "right",
          color: "#475569",
          fontSize: 13,
          fontWeight: 600,
          letterSpacing: "0.02em",
          fontVariantNumeric: "tabular-nums",
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        }}
      >
        {frameLabel}
      </span>
    </div>
  );
};
