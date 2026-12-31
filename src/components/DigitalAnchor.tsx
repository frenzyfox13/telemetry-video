/**
 * src/components/DigitalAnchor.tsx
 * ================================
 * Reusable stylized 3D-shaded digital TV news anchor built cleanly with SVG
 * gradients (zero external images or APIs needed).
 *
 * Features:
 *   - Smooth sculpted 3D-style studio lighting on face, hair, suit, and tie.
 *   - Real syllable-paced mouth animation synced to word timestamps.
 *   - Periodic calm eye blinks + subtle breathing and head sway.
 *   - Deadpan broadcast expression designed to pair with parody news forecasts.
 *
 * Where to customize:
 *   - Change hair, skin, suit, or tie gradients inside `<defs>` below.
 *   - Adjust `blinkCycleFrames` to blink more or less frequently.
 */

import React from "react";

interface DigitalAnchorProps {
  /** Current Remotion frame */
  frame: number;
  /** 0 (closed) to 1 (open speaking) mouth openness */
  mouthOpenness: number;
  /** Width/height container sizing passed from the parent template */
  style?: React.CSSProperties;
}

export const DigitalAnchor: React.FC<DigitalAnchorProps> = ({
  frame,
  mouthOpenness,
  style,
}) => {
  // Subtle human breathing + gentle newsroom sway
  const breatheY = Math.sin(frame * 0.085) * 4;
  const headTiltDeg = Math.sin(frame * 0.045) * 1.1;
  const headNodY = mouthOpenness * -2.2;

  // Quick natural blink roughly every 3.4 seconds (at 30fps)
  const blinkMod = frame % 102;
  const isBlinking = blinkMod >= 96 && blinkMod <= 99;
  const eyeScaleY = isBlinking ? 0.12 : 1.0;

  // Smooth mouth shape parameters (deadpan speaking oval)
  const clampedMouth = Math.max(0, Math.min(1, mouthOpenness));
  const mouthHeight = 2 + clampedMouth * 12;
  const mouthWidth = 26 - clampedMouth * 3;

  return (
    <svg
      viewBox="0 0 420 520"
      style={{
        display: "block",
        overflow: "visible",
        transform: `translateY(${breatheY}px)`,
        filter: "drop-shadow(0 20px 36px rgba(0, 0, 0, 0.58))",
        ...style,
      }}
    >
      <defs>
        {/* Smooth sculpted 3D skin lighting */}
        <radialGradient id="daSkin" cx="46%" cy="38%" r="60%">
          <stop offset="0%" stopColor="#F0C7A8" />
          <stop offset="58%" stopColor="#D7A17E" />
          <stop offset="100%" stopColor="#9C694B" />
        </radialGradient>

        {/* Neck shadow gradient */}
        <linearGradient id="daNeck" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#9B694C" />
          <stop offset="45%" stopColor="#C99270" />
          <stop offset="100%" stopColor="#B88262" />
        </linearGradient>

        {/* Sculpted matte hair gradient */}
        <linearGradient id="daHair" x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor="#5C4030" />
          <stop offset="45%" stopColor="#3B261B" />
          <stop offset="100%" stopColor="#21140E" />
        </linearGradient>

        {/* Charcoal broadcast suit jacket */}
        <linearGradient id="daSuit" x1="0" y1="0" x2="1" y2="0.9">
          <stop offset="0%" stopColor="#3A404A" />
          <stop offset="35%" stopColor="#252A32" />
          <stop offset="100%" stopColor="#14181F" />
        </linearGradient>

        <linearGradient id="daLapel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#434A56" />
          <stop offset="100%" stopColor="#1D222A" />
        </linearGradient>

        {/* Crisp white shirt shading */}
        <linearGradient id="daShirt" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#CBD5E1" />
          <stop offset="50%" stopColor="#F8FAFC" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>

        {/* Diagonal striped tie pattern (matches classic cable-news look) */}
        <pattern
          id="daTieStripe"
          width="14"
          height="14"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(35)"
        >
          <rect width="14" height="14" fill="#1E2430" />
          <rect width="4" height="14" fill="#B8C2D4" opacity="0.85" />
        </pattern>
      </defs>

      {/* ------------------------------------------------------------------ */}
      {/* TORSO, SUIT, SHIRT & STRIPED TIE                                   */}
      {/* ------------------------------------------------------------------ */}
      <g>
        {/* Main suit shoulders & torso */}
        <path
          d="M 52 520 L 66 368 Q 76 322 142 304 L 278 304 Q 344 322 354 368 L 368 520 Z"
          fill="url(#daSuit)"
        />
        {/* Subtle shoulder rim highlights for 3D depth */}
        <path
          d="M 76 362 Q 92 326 142 308"
          fill="none"
          stroke="rgba(255,255,255,0.16)"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M 344 362 Q 328 326 278 308"
          fill="none"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="4"
          strokeLinecap="round"
        />

        {/* Shirt V-front */}
        <path d="M 164 300 L 256 300 L 236 474 L 184 474 Z" fill="url(#daShirt)" />

        {/* Striped tie knot + blade */}
        <path d="M 197 328 L 223 328 L 218 349 L 202 349 Z" fill="url(#daTieStripe)" />
        <path d="M 202 349 L 218 349 L 230 462 L 210 482 L 190 462 Z" fill="url(#daTieStripe)" />
        <path d="M 202 349 L 210 349 L 210 482 L 190 462 Z" fill="rgba(255,255,255,0.08)" />

        {/* Left & right shirt collars */}
        <path d="M 164 294 L 210 330 L 178 346 L 154 312 Z" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
        <path d="M 256 294 L 210 330 L 242 346 L 266 312 Z" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="1.5" />

        {/* Left & right sculpted suit lapels */}
        <path d="M 152 302 L 186 304 L 210 478 L 174 470 L 132 372 Z" fill="url(#daLapel)" stroke="#11151B" strokeWidth="1.5" />
        <path d="M 268 302 L 234 304 L 210 478 L 246 470 L 288 372 Z" fill="url(#daLapel)" stroke="#11151B" strokeWidth="1.5" />

        {/* Jacket center button */}
        <circle cx="210" cy="494" r="6.5" fill="#11151B" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" />
      </g>

      {/* ------------------------------------------------------------------ */}
      {/* NECK (tucked snugly into collar for natural broadcast proportions) */}
      {/* ------------------------------------------------------------------ */}
      <path d="M 182 252 L 238 252 L 244 316 Q 210 330 176 316 Z" fill="url(#daNeck)" />

      {/* ------------------------------------------------------------------ */}
      {/* HEAD (gentle tilt + nod during speech)                             */}
      {/* ------------------------------------------------------------------ */}
      <g
        style={{
          transform: `translateY(${16 + headNodY}px) rotate(${headTiltDeg}deg)`,
          transformOrigin: "210px 268px",
        }}
      >
        {/* Ears */}
        <ellipse cx="141" cy="186" rx="11" ry="22" fill="#C99270" />
        <ellipse cx="279" cy="186" rx="11" ry="22" fill="#B57E5D" />

        {/* Smooth sculpted 3D head oval */}
        <path
          d="M 146 154 C 146 92, 274 92, 274 154 C 274 214, 248 264, 210 264 C 172 264, 146 214, 146 154 Z"
          fill="url(#daSkin)"
        />

        {/* Subtle nose ridge highlight & tip shadow */}
        <path
          d="M 210 162 L 208 202"
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <ellipse cx="210" cy="206" rx="12" ry="6" fill="rgba(120,66,40,0.24)" />

        {/* Deadpan straight eyebrows */}
        <path d="M 166 154 Q 182 148 196 154" fill="none" stroke="#2D1C13" strokeWidth="5.5" strokeLinecap="round" />
        <path d="M 224 154 Q 238 148 254 154" fill="none" stroke="#2D1C13" strokeWidth="5.5" strokeLinecap="round" />

        {/* Blinking eyes */}
        <g style={{ transform: `scaleY(${eyeScaleY})`, transformOrigin: "182px 172px" }}>
          <ellipse cx="182" cy="172" rx="13" ry="8" fill="#F8FAFC" />
          <circle cx="182" cy="172" r="5.5" fill="#2A1D16" />
          <circle cx="184" cy="170" r="1.8" fill="#FFFFFF" />
        </g>
        <g style={{ transform: `scaleY(${eyeScaleY})`, transformOrigin: "238px 172px" }}>
          <ellipse cx="238" cy="172" rx="13" ry="8" fill="#F8FAFC" />
          <circle cx="238" cy="172" r="5.5" fill="#2A1D16" />
          <circle cx="240" cy="170" r="1.8" fill="#FFFFFF" />
        </g>

        {/* Synced speaking mouth */}
        <g>
          {/* Upper/lower lip shadow contour */}
          <ellipse
            cx="210"
            cy="232"
            rx={mouthWidth}
            ry={mouthHeight + 2.8}
            fill="rgba(155, 78, 66, 0.55)"
          />
          {/* Inner mouth cavity when speaking */}
          {clampedMouth > 0.12 ? (
            <>
              <ellipse cx="210" cy="232" rx={mouthWidth - 4} ry={mouthHeight - 1} fill="#361414" />
              {/* Subtle top teeth glint */}
              <rect
                x={210 - (mouthWidth - 8)}
                y={232 - mouthHeight + 1.2}
                width={(mouthWidth - 8) * 2}
                height={Math.min(4.2, mouthHeight * 0.45)}
                rx={1.5}
                fill="#F8FAFC"
                opacity={0.92}
              />
            </>
          ) : (
            <line
              x1={210 - mouthWidth + 2}
              y1="232"
              x2={210 + mouthWidth - 2}
              y2="232"
              stroke="#6B342D"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          )}
        </g>

        {/* Sculpted short brown 3D hair */}
        <path
          d="M 142 162 C 134 102, 168 74, 212 74 C 258 74, 286 106, 278 162 C 272 134, 258 116, 232 114 C 204 112, 178 118, 154 134 C 148 140, 145 150, 142 162 Z"
          fill="url(#daHair)"
        />
        {/* Crisp top studio sheen on hair */}
        <path
          d="M 168 98 Q 210 82 252 100"
          fill="none"
          stroke="rgba(255,255,255,0.16)"
          strokeWidth="6"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
};

