/**
 * src/components/Watermark.tsx
 * ============================
 * Subtle, auto-contrast creator watermark (`X @mujebolnedo`) shared across
 * all three HUD templates (`SportsHUD`, `FaceAudioHUD`, `GazeHUD`).
 *
 * Where to customize:
 *   - Change `label` below to update the handle across every preset at once.
 *   - Use `variant="dark"` on dark video frames and `variant="light"` on light cards.
 */

import React from "react";

interface WatermarkProps {
  label?: string;
  variant?: "dark" | "light";
  style?: React.CSSProperties;
}

export const Watermark: React.FC<WatermarkProps> = ({
  label = "X @mujebolnedo",
  variant = "dark",
  style,
}) => {
  const isLight = variant === "light";

  return (
    <div
      style={{
        pointerEvents: "none",
        fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        fontSize: 18,
        fontWeight: 600,
        letterSpacing: "0.08em",
        color: isLight ? "rgba(15, 23, 42, 0.62)" : "rgba(248, 250, 252, 0.72)",
        textShadow: isLight ? "none" : "0 1px 6px rgba(0, 0, 0, 0.6)",
        userSelect: "none",
        ...style,
      }}
    >
      {label}
    </div>
  );
};

