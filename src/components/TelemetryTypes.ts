/**
 * src/components/TelemetryTypes.ts
 * =================================
 * Shared TypeScript shapes for `src/data/telemetry.json` and `src/data/cues.json`.
 * Keeping all data contracts in one file makes it easy to add new measurements
 * or build future presets (`SportsHUD`, `GazeHUD`) with full type safety.
 *
 * Where to add new fields:
 *   - Add per-frame fields to `FaceAudioFrame` (or create `SportsFrame` / `GazeFrame`).
 *   - Add editable text/style options to `CuesData`.
 */

export interface VideoMeta {
  fileName: string;
  /** Public path passed to Remotion's `staticFile()`, e.g. "video/clip.mp4". Empty string renders placeholder mode. */
  videoSrc: string;
  width: number;
  height: number;
  fps: number;
  durationSec: number;
  frameCount: number;
  hasAudio: boolean;
}

/** Coordinates normalized to 0..1 relative to frame width/height */
export interface NormalizedPoint {
  x: number;
  y: number;
}

export interface FaceAudioFrame {
  frame: number;
  timeSec: number;
  faceDetected: boolean;
  /** Eye openness percentage (0 = closed, 100 = wide open) */
  eyeOpenPct: number;
  /** Mouth openness percentage (0 = closed, 100 = wide open) */
  mouthOpenPct: number;
  /** Normalized hand-to-mouth distance (0..100 scale, null if no hand visible) */
  handToMouthPct: number | null;
  /** Estimated voice pitch in Hz (null if silent/unvoiced) */
  pitchHz: number | null;
  /** Normalized mouth center for anchoring the circular mouth reticle */
  mouthCenter: NormalizedPoint | null;
  /** Suggested reticle radius as a fraction of frame width */
  mouthRadius: number;
  /** Normalized hand tip point if detected (used for subtle distance line) */
  handPoint: NormalizedPoint | null;
}

export interface SpectrogramData {
  /** Number of time columns across the full clip */
  columns: number;
  /** Number of frequency bins per column (low -> high) */
  bins: number;
  /** Column-major normalized values in 0..1: `values[col][bin]` */
  values: number[][];
}

export interface TelemetryData {
  preset: "face-audio" | "sports" | "gaze";
  meta: VideoMeta;
  frames: FaceAudioFrame[];
  spectrogram: SpectrogramData;
  summary?: {
    avgEyeOpenPct?: number;
    peakMouthOpenPct?: number;
    avgPitchHz?: number | null;
    minHandToMouthPct?: number | null;
  };
}

export interface SubtitleCue {
  startSec: number;
  endSec: number;
  text: string;
}

export interface CuesData {
  preset: "face-audio" | "sports" | "gaze";
  title: string;
  badgeLabel: string;
  accentColor: string;
  /** Optional subtle source credit pill shown in the bottom-left of GazeHUD */
  sourceLabel?: string;
  subtitles?: SubtitleCue[];
  headline?: string;
  /** Optional timestamped headline beats for SportsHUD */
  headlines?: SubtitleCue[];
}

/* -------------------------------------------------------------------------- */
/*                               Gaze preset                                  */
/* -------------------------------------------------------------------------- */

export interface GazeFrame {
  frame: number;
  timeSec: number;
  /** Index inside Phase 1 (used so Rewind visibly scrubs backward on chart + filmstrip) */
  sourceFrame?: number;
  /** Timestamp inside Phase 1 (scrubs backward during Rewind, slow forward during ⅓x) */
  sourceTimeSec?: number;
  faceDetected: boolean;
  /** True while the eye was mostly closed (blink) and iris reading was held steady */
  isBlink?: boolean;
  leftIris: NormalizedPoint | null;
  rightIris: NormalizedPoint | null;
  eyeCenter: NormalizedPoint;
  /** Exact normalized position of the tracked iris inside the `Eye detail 3.0x` crop card */
  irisInCrop?: NormalizedPoint;
  /** Smoothed horizontal eye movement offset (-1 left .. +1 right) */
  gazeX: number;
  /** Smoothed vertical eye movement offset (-1 up .. +1 down) */
  gazeY: number;
  /** Simulated sightline target point (0..1 within the video frame) */
  targetPoint: NormalizedPoint;
}

export interface GazeSegment {
  startSec: number;
  endSec: number;
  /** Playback pill label such as "1x", "Rewind", or "1/3x" */
  label: string;
}

export interface GazeTelemetryData {
  preset: "gaze";
  subject: "left" | "right" | "auto";
  meta: VideoMeta;
  /** Public path to the 3.0x zoomed eye-crop MP4 */
  eyeZoomSrc: string;
  eyeZoomFactor: number;
  /** Public paths to evenly spaced JPEG thumbnails for the filmstrip scrubber */
  thumbnails: string[];
  segments: GazeSegment[];
  /** Base Phase-1 series for the chart so Rewind visibly scrubs backward */
  chartHorizontal?: number[];
  chartVertical?: number[];
  chartTotalFrames?: number;
  frames: GazeFrame[];
  summary?: {
    trackedFrames: number;
    totalFrames: number;
    trackingCoveragePct: number;
    blinkFramesHeld?: number;
  };
}

