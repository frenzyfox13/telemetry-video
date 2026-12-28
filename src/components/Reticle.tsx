/**
 * src/components/Reticle.tsx
 * ==========================
 * Reusable SVG targeting reticles shared across presets:
 *   - `MouthReticle`: circular focus ring with subtle tick marks and crosshair lines.
 *     Built first for `FaceAudioHUD`.
 *   - `CornerReticle`: crisp corner-bracket box ready for `SportsHUD` & `GazeHUD`.
 *
 * Where to customize:
 *   - Change `strokeWidth`, tick count, or dash pattern below to refine the visual feel.
 *   - Pass any `accentColor` hex string from `src/data/cues.json`.
 */

import React from "react";

interface MouthReticleProps {
  /** Center X in pixels within the video canvas */
  cx: number;
  /** Center Y in pixels within the video canvas */
  cy: number;
  /** Circle radius in pixels */
  radius: number;
  /** Stroke color (defaults to sky blue) */
  color?: string;
  /** Subtle label drawn near the top-right arc */
  label?: string;
  /** Optional opacity (0..1) so the reticle gently fades when no face is tracked */
  opacity?: number;
  /** Current frame number for gentle breathing/rotation motion */
  frame?: number;
}

export const MouthReticle: React.FC<MouthReticleProps> = ({
  cx,
  cy,
  radius,
  color = "#38BDF8",
  label,
  opacity = 1,
  frame = 0,
}) => {
  // Very subtle breathing motion so the ring feels alive without distracting from the person
  const rotation = (frame * 0.4) % 360;
  const outerRadius = radius * 1.24;

  return (
    <g opacity={opacity} style={{ pointerEvents: "none" }}>
      {/* Soft inner halo */}
      <circle
        cx={cx}
        cy={cy}
        r={radius}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeOpacity={0.92}
      />

      {/* Slowly turning dashed outer ring */}
      <circle
        cx={cx}
        cy={cy}
        r={outerRadius}
        fill="none"
        stroke={color}
        strokeWidth={1.25}
        strokeDasharray="6 7"
        strokeOpacity={0.55}
        transform={`rotate(${rotation} ${cx} ${cy})`}
      />

      {/* Four cardinal hairlines */}
      <line x1={cx - outerRadius - 8} y1={cy} x2={cx - radius + 4} y2={cy} stroke={color} strokeWidth={1.5} strokeOpacity={0.8} />
      <line x1={cx + radius - 4} y1={cy} x2={cx + outerRadius + 8} y2={cy} stroke={color} strokeWidth={1.5} strokeOpacity={0.8} />
      <line x1={cx} y1={cy - outerRadius - 8} x2={cx} y2={cy - radius + 4} stroke={color} strokeWidth={1.5} strokeOpacity={0.8} />
      <line x1={cx} y1={cy + radius - 4} x2={cx} y2={cy + outerRadius + 8} stroke={color} strokeWidth={1.5} strokeOpacity={0.8} />

      {/* Center focus dot */}
      <circle cx={cx} cy={cy} r={2.5} fill={color} fillOpacity={0.9} />

      {/* Optional compact label tag */}
      {label ? (
        <g transform={`translate(${cx + outerRadius + 10}, ${cy - radius * 0.45})`}>
          <line x1={-12} y1={6} x2={-2} y2={0} stroke={color} strokeWidth={1} strokeOpacity={0.7} />
          <text
            x={2}
            y={4}
            fill="#F8FAFC"
            fontSize={12}
            fontWeight={600}
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            letterSpacing="0.06em"
          >
            {label}
          </text>
        </g>
      ) : null}
    </g>
  );
};

interface CornerReticleProps {
  x: number;
  y: number;
  width: number;
  height: number;
  color?: string;
  cornerLength?: number;
  strokeWidth?: number;
}

/**
 * Minimal corner-bracket frame used around the full viewport or tracked regions
 * (reused across `FaceAudioHUD`, `SportsHUD`, and `GazeHUD`).
 */
export const CornerReticle: React.FC<CornerReticleProps> = ({
  x,
  y,
  width,
  height,
  color = "rgba(248, 250, 252, 0.55)",
  cornerLength = 22,
  strokeWidth = 2,
}) => {
  const x2 = x + width;
  const y2 = y + height;

  return (
    <g fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round">
      {/* Top-left */}
      <path d={`M ${x} ${y + cornerLength} L ${x} ${y} L ${x + cornerLength} ${y}`} />
      {/* Top-right */}
      <path d={`M ${x2 - cornerLength} ${y} L ${x2} ${y} L ${x2} ${y + cornerLength}`} />
      {/* Bottom-left */}
      <path d={`M ${x} ${y2 - cornerLength} L ${x} ${y2} L ${x + cornerLength} ${y2}`} />
      {/* Bottom-right */}
      <path d={`M ${x2 - cornerLength} ${y2} L ${x2} ${y2} L ${x2} ${y2 - cornerLength}`} />
    </g>
  );
};

