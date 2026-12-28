/**
 * src/components/MetricBadge.tsx
 * ==============================
 * Clean, human-readable HUD pills and animated progress bars.
 *
 * Components exported:
 *   - `StatusPill`: compact badge for mode/status labels (e.g. "LIVE CAPTURE", "SLOW-MO").
 *   - `MetricBar`: labeled numeric readout with a smooth percentage bar.
 *
 * Where to customize:
 *   - Adjust typography, padding, or frosted-glass background opacity below.
 */

import React from "react";

interface StatusPillProps {
  label: string;
  accentColor?: string;
  /** Optional subtle pulsing dot beside the label */
  showDot?: boolean;
}

export const StatusPill: React.FC<StatusPillProps> = ({
  label,
  accentColor = "#38BDF8",
  showDot = true,
}) => {
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        padding: "6px 12px",
        borderRadius: 999,
        backgroundColor: "rgba(9, 14, 24, 0.72)",
        border: `1px solid rgba(248, 250, 252, 0.16)`,
        backdropFilter: "blur(8px)",
      }}
    >
      {showDot ? (
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: "50%",
            backgroundColor: accentColor,
            boxShadow: `0 0 10px ${accentColor}`,
          }}
        />
      ) : null}
      <span
        style={{
          color: "#F8FAFC",
          fontSize: 12,
          fontWeight: 600,
          letterSpacing: "0.08em",
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        }}
      >
        {label}
      </span>
    </div>
  );
};

interface MetricBarProps {
  /** Friendly metric name shown on the left (e.g. "EYE OPENNESS") */
  label: string;
  /** Numeric value from 0..100, or null when unavailable */
  value: number | null;
  /** Unit suffix such as "%" */
  unit?: string;
  /** Bar fill color */
  accentColor?: string;
  /** Width of the card in pixels */
  width?: number;
}

export const MetricBar: React.FC<MetricBarProps> = ({
  label,
  value,
  unit = "%",
  accentColor = "#38BDF8",
  width = 232,
}) => {
  const clamped = value === null ? 0 : Math.max(0, Math.min(100, value));
  const displayText = value === null ? "—" : `${Math.round(clamped)}${unit}`;

  return (
    <div
      style={{
        width,
        display: "flex",
        flexDirection: "column",
        gap: 6,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
        }}
      >
        <span
          style={{
            color: "rgba(226, 232, 240, 0.85)",
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: "0.08em",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          }}
        >
          {label}
        </span>
        <span
          style={{
            color: "#F8FAFC",
            fontSize: 15,
            fontWeight: 700,
            fontVariantNumeric: "tabular-nums",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          }}
        >
          {displayText}
        </span>
      </div>

      {/* Progress track */}
      <div
        style={{
          width: "100%",
          height: 6,
          borderRadius: 999,
          backgroundColor: "rgba(248, 250, 252, 0.14)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: `${clamped}%`,
            height: "100%",
            borderRadius: 999,
            backgroundColor: accentColor,
            boxShadow: value === null ? "none" : `0 0 10px ${accentColor}80`,
          }}
        />
      </div>
    </div>
  );
};

