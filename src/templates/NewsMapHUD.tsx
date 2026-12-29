/**
 * src/templates/NewsMapHUD.tsx
 * ============================
 * Reusable landscape (1280 × 720) aerial satellite news-explainer map template
 * driven by `src/data/news_map.json`.
 *
 * Uses two photorealistic pre-dawn satellite images inside `public/assets/`:
 *   - `regionalMap`: high-altitude regional approach (Florida Keys -> Havana)
 *   - `harborMap`:   close-up aerial zoom of Havana Harbor / Port of Havana
 *
 * Scenes (default 600 frames / 20.0s @ 30fps):
 *   1. Regional Approach (`scene1Frames`, 0..225):
 *        Slow aerial push-in, dashed illustrative flight corridor, 2 animated
 *        top-down F-35 fighter jets with shadows & glowing afterburners, live clock.
 *   2. Harbor Close-Up (`scene2Frames`, 225..450):
 *        Crossfade into Havana Harbor satellite imagery, pulsing target reticles
 *        over the shipyard/warehouses, F-35 flyover, precision munition arcs,
 *        restrained shockwave ripples & drifting smoke wisps.
 *   3. Immediate Aftermath (`scene3Frames`, 450..600):
 *        Softly dimmed harbor backdrop with balanced 2-column neutral news summary
 *        and published source attribution.
 *
 * Where to customize:
 *   - Adjust text, labels, timestamps, and summary points in `src/data/news_map.json`.
 *   - Swap target pin coordinates (`TARGET_POINTS`) once inspecting the generated map still.
 */

import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Watermark } from "../components/Watermark";

export interface NewsMapData {
  badge: string;
  routeDisclaimer: string;
  handle?: string;
  regionalMap: string;
  harborMap: string;
  sourcesLine: string;
  scene1Frames?: number;
  scene2Frames?: number;
  scene3Frames?: number;
  regionalLabels: {
    origin: string;
    destination: string;
    waterway: string;
  };
  harborLabels: {
    channel: string;
    target: string;
  };
  scene1: {
    clockStart: string;
    clockEnd: string;
    kicker: string;
    headline: string;
    subtext: string;
  };
  scene2: {
    clock: string;
    kicker: string;
    headline: string;
    subtext: string;
  };
  scene3: {
    title: string;
    leftHeading: string;
    leftPoints: string[];
    rightHeading: string;
    rightPoints: string[];
  };
}

type NewsMapHUDProps = {
  data: NewsMapData;
};

const AMBER = "#F59E0B";
const ALERT = "#EF4444";
const SLATE_PANEL = "rgba(8, 12, 20, 0.84)";

/** Point + tangent angle along a quadratic Bézier curve so jets bank & face forward naturally */
function quadBezier(
  t: number,
  p0: [number, number],
  p1: [number, number],
  p2: [number, number]
) {
  const u = 1 - t;
  const x = u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0];
  const y = u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1];
  const dx = 2 * u * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]);
  const dy = 2 * u * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]);
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  return { x, y, angleDeg };
}

/** Crisp top-down F-35 fighter jet SVG with soft ground shadow and glowing afterburner */
const F35Jet: React.FC<{
  x: number;
  y: number;
  angleDeg: number;
  scale?: number;
  frame: number;
}> = ({ x, y, angleDeg, scale = 1, frame }) => {
  const flicker = 0.8 + Math.abs(Math.sin(frame * 0.7)) * 0.35;
  return (
    <g>
      {/* Offset altitude shadow beneath jet */}
      <g
        transform={`translate(${(x + 18 * scale).toFixed(1)}, ${(y + 22 * scale).toFixed(1)}) rotate(${angleDeg.toFixed(1)}) scale(${(scale * 0.92).toFixed(3)})`}
        opacity={0.32}
      >
        <path
          d="M 28 0 L 12 -4 L -4 -22 L -11 -22 L -8 -5 L -22 -12 L -26 -12 L -22 -3 L -26 0 L -22 3 L -26 12 L -22 12 L -8 5 L -11 22 L -4 22 L 12 4 Z"
          fill="#020617"
        />
      </g>

      {/* Jet body (nose pointing along +X) */}
      <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${angleDeg.toFixed(1)}) scale(${scale.toFixed(3)})`}>
        {/* Glowing engine exhaust plume */}
        <ellipse
          cx={-32 - flicker * 6}
          cy={0}
          rx={12 * flicker}
          ry={3.8}
          fill={AMBER}
          opacity={0.72}
        />
        <ellipse cx={-28} cy={0} rx={6 * flicker} ry={2.2} fill="#FEF3C7" opacity={0.95} />

        {/* Stealth airframe silhouette */}
        <path
          d="M 28 0 L 12 -4 L -4 -22 L -11 -22 L -8 -5 L -22 -12 L -26 -12 L -22 -3 L -26 0 L -22 3 L -26 12 L -22 12 L -8 5 L -11 22 L -4 22 L 12 4 Z"
          fill="#E2E8F0"
          stroke="#0F172A"
          strokeWidth={1}
        />
        {/* Wing shading & dorsal spine */}
        <path d="M 16 0 L -6 -19 L -8 -4 L -23 -9 L -20 0 Z" fill="#CBD5E1" opacity={0.8} />
        {/* Canopy glass glint */}
        <ellipse cx={12} cy={0} rx={7} ry={2.2} fill="#38BDF8" stroke="#0F172A" strokeWidth={0.6} />
      </g>
    </g>
  );
};

/** Subtle pulsing geographic pin with dark frosted label pill */
const MapPin: React.FC<{
  x: number;
  y: number;
  label: string;
  color?: string;
  frame: number;
  align?: "left" | "right";
}> = ({ x, y, label, color = "#F8FAFC", frame, align = "right" }) => {
  const pulse = (frame % 45) / 45;
  const labelOffsetX = align === "right" ? 18 : -18;

  return (
    <g transform={`translate(${x}, ${y})`}>
      <circle
        cx={0}
        cy={0}
        r={8 + pulse * 22}
        fill="none"
        stroke={color}
        strokeWidth={1.6}
        opacity={(1 - pulse) * 0.75}
      />
      <circle cx={0} cy={0} r={5.5} fill={color} stroke="#020617" strokeWidth={1.8} />
      <g transform={`translate(${labelOffsetX}, 4)`}>
        <text
          x={0}
          y={0}
          textAnchor={align === "right" ? "start" : "end"}
          fill="#F8FAFC"
          fontSize={13}
          fontWeight={800}
          letterSpacing="0.09em"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          style={{ paintOrder: "stroke", stroke: "rgba(2,6,23,0.9)", strokeWidth: 5 }}
        >
          {label}
        </text>
      </g>
    </g>
  );
};

export const NewsMapHUD: React.FC<NewsMapHUDProps> = ({ data }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const s1 = data.scene1Frames ?? 225;
  const s2 = data.scene2Frames ?? 225;
  const s2Start = s1;
  const s3Start = s1 + s2;

  const isScene1 = frame < s2Start;
  const isScene2 = frame >= s2Start && frame < s3Start;
  const isScene3 = frame >= s3Start;

  // Crossfade between regional map and harbor aerial zoom
  const harborFade = interpolate(frame, [s2Start - 16, s2Start + 16], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Gentle cinematic camera zoom
  const regionalScale = interpolate(frame, [0, s2Start], [1.0, 1.18], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const harborScale = interpolate(frame, [s2Start, s3Start + 150], [1.04, 1.16], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const handleText = data.handle || "X @mujebolnedo";

  // Pixel-accurate coordinates on `map_florida_cuba.jpg` (1280 × 720)
  const regP0: [number, number] = [542, 262]; // Florida Keys
  const regP1: [number, number] = [445, 425]; // Straits of Florida sweep
  const regP2: [number, number] = [428, 586]; // Havana Harbor coastline
  const jetT1 = interpolate(frame, [18, s2Start - 18], [0, 0.96], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const jet1 = quadBezier(jetT1, regP0, regP1, regP2);
  const jet1Wing = quadBezier(Math.max(0, jetT1 - 0.09), regP0, regP1, regP2);

  // Pixel-accurate harbor flyover & shipyard/warehouse piers on `map_havana_harbor.jpg`
  const localS2 = Math.max(0, frame - s2Start);
  const harP0: [number, number] = [260, 115];
  const harP1: [number, number] = [680, 290];
  const harP2: [number, number] = [1150, 560];
  const jetT2 = interpolate(localS2, [10, 140], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const jet2 = quadBezier(jetT2, harP0, harP1, harP2);
  const jet2Wing = quadBezier(Math.max(0, jetT2 - 0.1), harP0, harP1, harP2);

  const harborTargets: [number, number][] = [
    [945, 275], // North-east container & warehouse pier
    [1005, 382], // East shipyard quay
    [825, 492], // South-east naval shipyard docks
  ];

  const activeClock = isScene1 ? (frame > 130 ? data.scene1.clockEnd : data.scene1.clockStart) : data.scene2.clock;

  return (
    <AbsoluteFill style={{ backgroundColor: "#04070E", overflow: "hidden", fontFamily: "ui-sans-serif, system-ui, -apple-system, sans-serif" }}>
      {/* 1. Regional satellite layer + geographically locked SVG overlays */}
      <AbsoluteFill
        style={{
          opacity: 1 - harborFade * 0.95,
          transform: `translateY(${interpolate(frame, [0, s2Start], [0, -76], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }).toFixed(1)}px) scale(${regionalScale.toFixed(4)})`,
          transformOrigin: "45% 45%",
        }}
      >
        <Img
          src={staticFile(data.regionalMap)}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />

        {isScene1 ? (
          <svg width={1280} height={720} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
            <text
              x={645}
              y={415}
              fill="rgba(226, 232, 240, 0.58)"
              fontSize={16}
              fontWeight={700}
              letterSpacing="0.28em"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            >
              {data.regionalLabels.waterway}
            </text>

            {/* Dashed illustrative route path */}
            <path
              d={`M ${regP0[0]} ${regP0[1]} Q ${regP1[0]} ${regP1[1]} ${regP2[0]} ${regP2[1]}`}
              fill="none"
              stroke="rgba(245, 158, 11, 0.45)"
              strokeWidth={3}
              strokeDasharray="10 10"
            />
            <path
              d={`M ${regP0[0]} ${regP0[1]} Q ${regP1[0]} ${regP1[1]} ${jet1.x} ${jet1.y}`}
              fill="none"
              stroke={AMBER}
              strokeWidth={3.5}
              strokeOpacity={0.95}
            />

            <MapPin x={regP0[0]} y={regP0[1]} label={data.regionalLabels.origin} color="#F8FAFC" frame={frame} />
            <MapPin x={regP2[0]} y={regP2[1]} label={data.regionalLabels.destination} color={ALERT} frame={frame} align="right" />

            {/* Two top-down F-35 jets flying south in formation */}
            <F35Jet x={jet1Wing.x + 28} y={jet1Wing.y - 10} angleDeg={jet1Wing.angleDeg} scale={0.92} frame={frame} />
            <F35Jet x={jet1.x} y={jet1.y} angleDeg={jet1.angleDeg} scale={1.1} frame={frame} />
          </svg>
        ) : null}
      </AbsoluteFill>

      {/* 2. Close-up Havana Harbor satellite layer + geographically locked strike SVG */}
      {harborFade > 0 ? (
        <AbsoluteFill
          style={{
            opacity: harborFade,
            transform: `scale(${harborScale.toFixed(4)})`,
            transformOrigin: "72% 52%",
          }}
        >
          <Img
            src={staticFile(data.harborMap)}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              filter: isScene3 ? "brightness(0.42) blur(2px)" : "brightness(0.95)",
            }}
          />

          {isScene2 ? (
            <svg width={1280} height={720} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
              {/* Dashed flyover corridor */}
              <path
                d={`M ${harP0[0]} ${harP0[1]} Q ${harP1[0]} ${harP1[1]} ${harP2[0]} ${harP2[1]}`}
                fill="none"
                stroke="rgba(245, 158, 11, 0.4)"
                strokeWidth={2.5}
                strokeDasharray="8 10"
              />

              {/* Pulsing target reticles & subtle impact ripples locked to real piers */}
              {harborTargets.map(([tx, ty], idx) => {
                const impactStart = 66 + idx * 14;
                const impactProgress = interpolate(localS2, [impactStart, impactStart + 42], [0, 1], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                });
                const hit = localS2 >= impactStart;
                const pulse = ((localS2 + idx * 12) % 40) / 40;

                return (
                  <g key={idx} transform={`translate(${tx}, ${ty})`}>
                    <circle
                      cx={0}
                      cy={0}
                      r={18 + pulse * 10}
                      fill="none"
                      stroke={hit ? ALERT : AMBER}
                      strokeWidth={1.8}
                      strokeOpacity={hit ? 0.85 : 0.72}
                      strokeDasharray="5 4"
                    />
                    <circle cx={0} cy={0} r={4.5} fill={hit ? ALERT : AMBER} />

                    {hit ? (
                      <>
                        <circle
                          cx={0}
                          cy={0}
                          r={10 + impactProgress * 72}
                          fill="none"
                          stroke={AMBER}
                          strokeWidth={3.5 * (1 - impactProgress)}
                          opacity={(1 - impactProgress) * 0.9}
                        />
                        <circle
                          cx={0}
                          cy={0}
                          r={8 + impactProgress * 30}
                          fill="rgba(245, 158, 11, 0.28)"
                          opacity={(1 - impactProgress * 0.7) * 0.85}
                        />
                      </>
                    ) : null}
                  </g>
                );
              })}

              {/* Crisp harbor target callout */}
              <text
                x={920}
                y={222}
                textAnchor="middle"
                fill="#FDE68A"
                fontSize={13}
                fontWeight={800}
                letterSpacing="0.1em"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                style={{ paintOrder: "stroke", stroke: "rgba(2,6,23,0.92)", strokeWidth: 5 }}
              >
                {data.harborLabels.target}
              </text>

              {/* Overhead F-35s sweeping across Havana Harbor */}
              {jetT2 < 0.99 ? (
                <>
                  <F35Jet x={jet2Wing.x + 22} y={jet2Wing.y + 34} angleDeg={jet2Wing.angleDeg} scale={1.1} frame={frame} />
                  <F35Jet x={jet2.x} y={jet2.y} angleDeg={jet2.angleDeg} scale={1.28} frame={frame} />
                </>
              ) : null}
            </svg>
          ) : null}
        </AbsoluteFill>
      ) : null}

      {/* Subtle cinematic vignette */}
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(180deg, rgba(2,6,23,0.62) 0%, rgba(2,6,23,0.08) 28%, rgba(2,6,23,0.12) 66%, rgba(2,6,23,0.84) 100%)",
          pointerEvents: "none",
        }}
      />

      {/* Top persistent broadcast header (Scenes 1 & 2) */}
      {!isScene3 ? (
        <div
          style={{
            position: "absolute",
            top: 26,
            left: 34,
            right: 34,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                padding: "7px 14px",
                borderRadius: 999,
                backgroundColor: "rgba(239, 68, 68, 0.9)",
                color: "#FFFFFF",
                fontSize: 12,
                fontWeight: 800,
                letterSpacing: "0.09em",
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
              }}
            >
              {data.badge}
            </div>
            <div
              style={{
                padding: "7px 12px",
                borderRadius: 999,
                backgroundColor: SLATE_PANEL,
                border: "1px solid rgba(255,255,255,0.18)",
                color: AMBER,
                fontSize: 12,
                fontWeight: 700,
                fontVariantNumeric: "tabular-nums",
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
              }}
            >
              {activeClock} LOCAL
            </div>
          </div>

          <div
            style={{
              padding: "6px 12px",
              borderRadius: 999,
              backgroundColor: SLATE_PANEL,
              border: "1px solid rgba(255,255,255,0.16)",
              color: "rgba(226,232,240,0.88)",
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: "0.09em",
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
            }}
          >
            {data.routeDisclaimer}
          </div>
        </div>
      ) : null}

      {/* Lower-third caption bar (Scenes 1 & 2) */}
      {!isScene3 ? (
        <div
          style={{
            position: "absolute",
            left: 34,
            right: 34,
            bottom: 30,
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
            gap: 20,
          }}
        >
          <div
            style={{
              maxWidth: 820,
              padding: "16px 22px",
              borderRadius: 14,
              backgroundColor: SLATE_PANEL,
              borderLeft: `4px solid ${isScene2 ? ALERT : AMBER}`,
              backdropFilter: "blur(8px)",
              display: "flex",
              flexDirection: "column",
              gap: 5,
            }}
          >
            <span
              style={{
                color: isScene2 ? "#FCA5A5" : AMBER,
                fontSize: 11,
                fontWeight: 800,
                letterSpacing: "0.12em",
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
              }}
            >
              {isScene1 ? data.scene1.kicker : data.scene2.kicker}
            </span>
            <span style={{ color: "#FFFFFF", fontSize: 25, fontWeight: 800, letterSpacing: "-0.02em", lineHeight: 1.15 }}>
              {isScene1 ? data.scene1.headline : data.scene2.headline}
            </span>
            <span style={{ color: "#CBD5E1", fontSize: 14.5, fontWeight: 500 }}>
              {isScene1 ? data.scene1.subtext : data.scene2.subtext}
            </span>
          </div>

          <Watermark label={handleText} variant="dark" style={{ fontSize: 14, paddingBottom: 6 }} />
        </div>
      ) : null}

      {/* 5. Scene 3: Neutral 2-column aftermath summary */}
      {isScene3 ? (() => {
        const enter = spring({
          frame: frame - s3Start,
          fps,
          config: { damping: 16, stiffness: 120 },
        });
        return (
          <AbsoluteFill
            style={{
              padding: "54px 64px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              opacity: enter,
              transform: `translateY(${((1 - enter) * 20).toFixed(1)}px)`,
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span style={{ color: AMBER, fontSize: 13, fontWeight: 800, letterSpacing: "0.14em", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>
                {data.badge}
              </span>
              <h2 style={{ margin: 0, color: "#FFFFFF", fontSize: 44, fontWeight: 900, letterSpacing: "-0.025em" }}>
                {data.scene3.title}
              </h2>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 28 }}>
              <div
                style={{
                  position: "relative",
                  overflow: "hidden",
                  padding: "30px 28px 26px 28px",
                  borderRadius: 18,
                  backgroundColor: SLATE_PANEL,
                  border: "1px solid rgba(255,255,255,0.1)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 14,
                }}
              >
                <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 4, backgroundColor: AMBER }} />
                <span style={{ color: AMBER, fontSize: 14, fontWeight: 800, letterSpacing: "0.1em", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>
                  {data.scene3.leftHeading}
                </span>
                {data.scene3.leftPoints.map((pt) => (
                  <p key={pt} style={{ margin: 0, color: "#F1F5F9", fontSize: 20, fontWeight: 600, lineHeight: 1.35 }}>
                    • {pt}
                  </p>
                ))}
              </div>

              <div
                style={{
                  position: "relative",
                  overflow: "hidden",
                  padding: "30px 28px 26px 28px",
                  borderRadius: 18,
                  backgroundColor: SLATE_PANEL,
                  border: "1px solid rgba(255,255,255,0.1)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 14,
                }}
              >
                <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 4, backgroundColor: ALERT }} />
                <span style={{ color: "#FCA5A5", fontSize: 14, fontWeight: 800, letterSpacing: "0.1em", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>
                  {data.scene3.rightHeading}
                </span>
                {data.scene3.rightPoints.map((pt) => (
                  <p key={pt} style={{ margin: 0, color: "#F1F5F9", fontSize: 20, fontWeight: 600, lineHeight: 1.35 }}>
                    • {pt}
                  </p>
                ))}
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
              <span style={{ color: "#94A3B8", fontSize: 13, fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>
                {data.sourcesLine}
              </span>
              <Watermark label={handleText} variant="dark" style={{ fontSize: 14 }} />
            </div>
          </AbsoluteFill>
        );
      })() : null}
    </AbsoluteFill>
  );
};
