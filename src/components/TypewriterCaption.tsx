/**
 * src/components/TypewriterCaption.tsx
 * ====================================
 * Softly reveals the active subtitle line character-by-character as the clip plays.
 * Driven directly by `src/data/cues.json` so you can change the wording anytime
 * without touching React code.
 *
 * Where to customize:
 *   - Change `revealFraction` to make lines finish typing faster or slower.
 *   - Adjust `fontSize` / `maxWidth` to fit vertical (9:16) or landscape (16:9) frames.
 */

import React from "react";
import type { SubtitleCue } from "./TelemetryTypes";

interface TypewriterCaptionProps {
  cues: SubtitleCue[];
  currentSec: number;
  accentColor?: string;
  /** Fraction of each cue's duration used to finish typing (0.45 = typed out in first 45%) */
  revealFraction?: number;
}

export const TypewriterCaption: React.FC<TypewriterCaptionProps> = ({
  cues,
  currentSec,
  accentColor = "#38BDF8",
  revealFraction = 0.5,
}) => {
  const activeCue = cues.find((cue) => currentSec >= cue.startSec && currentSec <= cue.endSec);
  if (!activeCue) {
    return null;
  }

  const cueDuration = Math.max(0.2, activeCue.endSec - activeCue.startSec);
  const elapsed = Math.max(0, currentSec - activeCue.startSec);
  const typingProgress = Math.min(1, elapsed / (cueDuration * revealFraction));
  const charCount = Math.max(1, Math.floor(activeCue.text.length * typingProgress));
  const visibleText = activeCue.text.slice(0, charCount);
  const showCursor = typingProgress < 1 || Math.floor(currentSec * 2) % 2 === 0;

  return (
    <div
      style={{
        maxWidth: 680,
        padding: "12px 18px",
        borderRadius: 12,
        backgroundColor: "rgba(9, 14, 24, 0.76)",
        border: "1px solid rgba(248, 250, 252, 0.14)",
        backdropFilter: "blur(8px)",
      }}
    >
      <p
        style={{
          margin: 0,
          color: "#F8FAFC",
          fontSize: 22,
          lineHeight: 1.38,
          fontWeight: 500,
          letterSpacing: "-0.01em",
        }}
      >
        {visibleText}
        <span
          style={{
            display: "inline-block",
            width: 3,
            height: 20,
            marginLeft: 4,
            verticalAlign: "middle",
            backgroundColor: accentColor,
            opacity: showCursor ? 0.9 : 0,
          }}
        />
      </p>
    </div>
  );
};

