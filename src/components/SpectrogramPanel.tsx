/**
 * src/components/SpectrogramPanel.tsx
 * ===================================
 * Scrolling mel-spectrogram panel rendered purely with SVG rectangles so every
 * frame in Remotion stays crisp and deterministic (no canvas timing quirks).
 * Also shows the current vocal pitch readout in Hz right in the header.
 *
 * Where to customize:
 *   - Adjust `windowColumns` to zoom the scrolling time window wider or tighter.
 *   - Customize `intensityToColor()` to change the heat palette.
 */

import React from "react";
import type { SpectrogramData } from "./TelemetryTypes";

interface SpectrogramPanelProps {
  spectrogram: SpectrogramData;
  /** Playback progress from 0..1 */
  progress: number;
  /** Current voice pitch in Hz (null if unvoiced/quiet) */
  pitchHz: number | null;
  accentColor?: string;
  width?: number;
  height?: number;
  /** How many time columns to display inside the sliding window */
  windowColumns?: number;
}

/**
 * Maps a normalized energy value (0..1) to a warm-to-bright palette
 * so quiet breaths stay calm and spoken vowels glow clearly.
 */
function intensityToColor(value: number, accentColor: string): string {
  const v = Math.max(0, Math.min(1, value));
  if (v < 0.08) {
    return "rgba(15, 23, 42, 0.35)";
  }
  if (v < 0.45) {
    return `rgba(56, 189, 248, ${(0.22 + v * 0.9).toFixed(2)})`;
  }
  if (v < 0.78) {
    return `rgba(251, 191, 36, ${(0.45 + v * 0.5).toFixed(2)})`;
  }
  return accentColor;
}

export const SpectrogramPanel: React.FC<SpectrogramPanelProps> = ({
  spectrogram,
  progress,
  pitchHz,
  accentColor = "#F8FAFC",
  width = 320,
  height = 96,
  windowColumns = 40,
}) => {
  const { columns, bins, values } = spectrogram;
  const safeColumns = Math.max(1, columns);
  const safeBins = Math.max(1, bins);

  // Center playhead at the right edge of the visible window so older audio scrolls left
  const headCol = Math.min(safeColumns - 1, Math.max(0, Math.round(progress * (safeColumns - 1))));
  const startCol = Math.max(0, headCol - windowColumns + 1);
  const endCol = Math.min(safeColumns, startCol + windowColumns);

  const cellW = width / windowColumns;
  const cellH = height / safeBins;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 6,
        padding: "10px 12px",
        borderRadius: 12,
        backgroundColor: "rgba(9, 14, 24, 0.74)",
        border: "1px solid rgba(248, 250, 252, 0.14)",
        backdropFilter: "blur(8px)",
      }}
    >
      {/* Header row with label and live pitch Hz */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        }}
      >
        <span style={{ color: "rgba(226, 232, 240, 0.8)", fontSize: 11, fontWeight: 600, letterSpacing: "0.08em" }}>
          VOICE SPECTROGRAM
        </span>
        <span style={{ color: "#F8FAFC", fontSize: 12, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
          {pitchHz !== null ? `${Math.round(pitchHz)} Hz` : "— Hz"}
        </span>
      </div>

      {/* Scrolling frequency grid */}
      <svg width={width} height={height} style={{ display: "block", borderRadius: 6, overflow: "hidden" }}>
        <rect x={0} y={0} width={width} height={height} fill="rgba(15, 23, 42, 0.65)" />

        {Array.from({ length: endCol - startCol }).map((_, offsetIdx) => {
          const colIdx = startCol + offsetIdx;
          const column = values[colIdx] ?? [];
          // Right-align when fewer than `windowColumns` have passed at the start of the clip
          const xSlot = windowColumns - (endCol - startCol) + offsetIdx;
          const x = xSlot * cellW;

          return column.map((energy, binIdx) => {
            if (energy < 0.08) return null;
            // Higher frequencies sit near the top of the chart
            const y = height - (binIdx + 1) * cellH;
            return (
              <rect
                key={`${colIdx}-${binIdx}`}
                x={x}
                y={y}
                width={Math.ceil(cellW)}
                height={Math.ceil(cellH)}
                fill={intensityToColor(energy, accentColor)}
              />
            );
          });
        })}

        {/* Playhead line along the live right edge */}
        <line x1={width - 1} y1={0} x2={width - 1} y2={height} stroke="#F8FAFC" strokeWidth={2} strokeOpacity={0.75} />
      </svg>
    </div>
  );
};

