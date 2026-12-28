/**
 * src/components/LineChart.tsx
 * ============================
 * Dual-series Horizontal / Vertical live line chart synced to the current frame.
 * Styled with a clean light-mode card (`#FFFFFF`, subtle slate gridlines)
 * using `#2563EB` blue for Horizontal and `#F97316` orange for Vertical.
 *
 * Where to customize:
 *   - Swap `horizontalColor` / `verticalColor` to match a new palette.
 *   - Pass `variant="dark"` if reusing inside a dark preset like `SportsHUD`.
 */

import React from "react";

interface LineChartProps {
  /** Horizontal series values in [-1, 1] */
  horizontal: number[];
  /** Vertical series values in [-1, 1] */
  vertical: number[];
  /** Index of the active frame marker */
  currentIndex: number;
  width?: number;
  height?: number;
  title?: string;
  horizontalLabel?: string;
  verticalLabel?: string;
  horizontalColor?: string;
  verticalColor?: string;
  variant?: "light" | "dark";
}

export const LineChart: React.FC<LineChartProps> = ({
  horizontal,
  vertical,
  currentIndex,
  width = 640,
  height = 240,
  title = "Eye movement",
  horizontalLabel = "Horizontal",
  verticalLabel = "Vertical",
  horizontalColor = "#2563EB",
  verticalColor = "#F97316",
  variant = "light",
}) => {
  const isLight = variant === "light";
  const bg = isLight ? "#FFFFFF" : "rgba(9, 14, 24, 0.88)";
  const border = isLight ? "1px solid rgba(15, 23, 42, 0.08)" : "1px solid rgba(248, 250, 252, 0.14)";
  const shadow = isLight ? "0 6px 24px rgba(15, 23, 42, 0.05)" : "none";
  const titleColor = isLight ? "#0F172A" : "#F8FAFC";
  const legendColor = isLight ? "#475569" : "rgba(226, 232, 240, 0.85)";
  const gridColor = isLight ? "rgba(15, 23, 42, 0.08)" : "rgba(248, 250, 252, 0.08)";
  const axisColor = isLight ? "rgba(15, 23, 42, 0.16)" : "rgba(248, 250, 252, 0.16)";
  const playheadColor = isLight ? "rgba(15, 23, 42, 0.35)" : "rgba(248, 250, 252, 0.55)";
  const dotStroke = isLight ? "#FFFFFF" : "#0B1120";

  const headerH = 48;
  const padX = 20;
  const padY = 18;
  const plotH = Math.max(40, height - headerH);
  const chartW = Math.max(20, width - padX * 2);
  const chartH = Math.max(20, plotH - padY * 2);
  const total = Math.max(2, horizontal.length);
  const activeIdx = Math.max(0, Math.min(total - 1, currentIndex));

  const toX = (idx: number) => padX + (idx / (total - 1)) * chartW;
  const toY = (val: number) => {
    const clamped = Math.max(-1, Math.min(1, val));
    return padY + (1 - (clamped + 1) * 0.5) * chartH;
  };

  const buildPath = (series: number[], upTo: number) => {
    if (!series.length) return "";
    const end = Math.max(0, Math.min(series.length - 1, upTo));
    const pts: string[] = [];
    const step = Math.max(1, Math.floor(series.length / 220));
    for (let i = 0; i <= end; i += step) {
      pts.push(`${i === 0 ? "M" : "L"} ${toX(i).toFixed(1)} ${toY(series[i]).toFixed(1)}`);
    }
    if (end % step !== 0) {
      pts.push(`L ${toX(end).toFixed(1)} ${toY(series[end]).toFixed(1)}`);
    }
    return pts.join(" ");
  };

  const headX = toX(activeIdx);
  const headH = toY(horizontal[activeIdx] ?? 0);
  const headV = toY(vertical[activeIdx] ?? 0);
  const midY = padY + chartH * 0.5;
  const q1Y = padY + chartH * 0.25;
  const q3Y = padY + chartH * 0.75;

  return (
    <div
      style={{
        width,
        height,
        borderRadius: 18,
        backgroundColor: bg,
        border,
        boxShadow: shadow,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      {/* Card header with title + inline dot legend */}
      <div
        style={{
          height: headerH,
          padding: "0 20px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: `1px solid ${gridColor}`,
          fontFamily: "ui-sans-serif, system-ui, -apple-system, sans-serif",
        }}
      >
        <span style={{ color: titleColor, fontSize: 16, fontWeight: 600, letterSpacing: "-0.01em" }}>
          {title}
        </span>
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 13, fontWeight: 500, color: legendColor }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 9, height: 9, borderRadius: "50%", backgroundColor: horizontalColor }} />
            {horizontalLabel}
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 9, height: 9, borderRadius: "50%", backgroundColor: verticalColor }} />
            {verticalLabel}
          </span>
        </div>
      </div>

      {/* SVG plot */}
      <svg width={width} height={plotH} style={{ display: "block" }}>
        {/* Horizontal light grid lines */}
        <line x1={padX} y1={padY} x2={padX + chartW} y2={padY} stroke={gridColor} strokeDasharray="3 4" />
        <line x1={padX} y1={q1Y} x2={padX + chartW} y2={q1Y} stroke={gridColor} strokeDasharray="3 4" />
        <line x1={padX} y1={midY} x2={padX + chartW} y2={midY} stroke={axisColor} />
        <line x1={padX} y1={q3Y} x2={padX + chartW} y2={q3Y} stroke={gridColor} strokeDasharray="3 4" />
        <line x1={padX} y1={padY + chartH} x2={padX + chartW} y2={padY + chartH} stroke={gridColor} strokeDasharray="3 4" />

        {/* Subtle vertical grid guides */}
        {[0.25, 0.5, 0.75].map((frac) => (
          <line
            key={frac}
            x1={padX + chartW * frac}
            y1={padY}
            x2={padX + chartW * frac}
            y2={padY + chartH}
            stroke={gridColor}
            strokeDasharray="3 4"
          />
        ))}

        {/* Very light full-clip preview paths */}
        <path d={buildPath(horizontal, total - 1)} fill="none" stroke={horizontalColor} strokeOpacity={0.14} strokeWidth={1.5} />
        <path d={buildPath(vertical, total - 1)} fill="none" stroke={verticalColor} strokeOpacity={0.14} strokeWidth={1.5} />

        {/* Live progressive line curves up to current frame */}
        <path d={buildPath(horizontal, activeIdx)} fill="none" stroke={horizontalColor} strokeWidth={2.6} strokeLinejoin="round" strokeLinecap="round" />
        <path d={buildPath(vertical, activeIdx)} fill="none" stroke={verticalColor} strokeWidth={2.6} strokeLinejoin="round" strokeLinecap="round" />

        {/* Active vertical playhead marker */}
        <line x1={headX} y1={padY - 4} x2={headX} y2={padY + chartH + 4} stroke={playheadColor} strokeWidth={1.4} />

        {/* Solid live dot markers */}
        <circle cx={headX} cy={headH} r={5} fill={horizontalColor} stroke={dotStroke} strokeWidth={2} />
        <circle cx={headX} cy={headV} r={5} fill={verticalColor} stroke={dotStroke} strokeWidth={2} />
      </svg>
    </div>
  );
};
