"""
analyze/common.py
=================
Shared utilities used by every telemetry preset extractor (face-audio, sports, gaze)
and by the top-level `run.py` CLI runner.

What lives here:
  1. Path helpers for locating project folders (`input/`, `output/`, `public/video/`, `src/data/`).
  2. `probe_video()` — reads width, height, fps, duration, frame count, and audio presence via ffprobe.
  3. FFmpeg clip preparation helpers:
       - `prepare_playback_video()` copies/transcodes the source video into `public/video/`
         as an H.264 MP4 with yuv420p so Remotion renders smoothly on every machine.
       - `extract_audio_wav()` extracts a mono WAV file for Librosa pitch & spectrogram analysis.
       - `make_slowmo_clip()` and `make_rewind_clip()` create slow-motion or reversed clips
         for the `sports` and `gaze` presets.
  4. `write_json()` and `ensure_default_cues()` — clean JSON persistence for `telemetry.json`
     and editable `cues.json`.

Where to customize:
  - Adjust default H.264 encoding quality (`crf`) in `prepare_playback_video()`.
  - Edit starter captions/headlines for each preset inside `build_default_cues()`.
"""

from __future__ import annotations

import json
import shutil
import subprocess
from pathlib import Path
from typing import Any, Dict, Optional

# Project root is one level above `analyze/`
PROJECT_ROOT = Path(__file__).resolve().parent.parent
INPUT_DIR = PROJECT_ROOT / "input"
OUTPUT_DIR = PROJECT_ROOT / "output"
PUBLIC_VIDEO_DIR = PROJECT_ROOT / "public" / "video"
DATA_DIR = PROJECT_ROOT / "src" / "data"
MODELS_DIR = PROJECT_ROOT / "analyze" / "models"


def ensure_dirs() -> None:
    """Create standard workspace directories if they do not exist yet."""
    for folder in (INPUT_DIR, OUTPUT_DIR, PUBLIC_VIDEO_DIR, DATA_DIR, MODELS_DIR):
        folder.mkdir(parents=True, exist_ok=True)


def require_binary(name: str) -> str:
    """
    Find an executable like `ffmpeg` or `ffprobe` on PATH and fail loudly
    with a friendly message if it is missing.
    """
    resolved = shutil.which(name)
    if not resolved:
        raise FileNotFoundError(
            f"Could not find '{name}' on your PATH. "
            "Install FFmpeg (e.g. `winget install Gyan.FFmpeg`) and restart your terminal."
        )
    return resolved


def _parse_ratio(rate_str: str) -> float:
    """Convert an ffprobe frame-rate fraction like '30000/1001' into a float."""
    if not rate_str:
        return 30.0
    if "/" in rate_str:
        num_str, den_str = rate_str.split("/", 1)
        den = float(den_str)
        return float(num_str) / den if den else 30.0
    return float(rate_str)


def probe_video(video_path: Path) -> Dict[str, Any]:
    """
    Inspect a video file using `ffprobe` and return normalized metadata.

    Returned fields:
      - fileName: base filename (e.g. 'clip.mp4')
      - width, height: pixel dimensions
      - fps: frames per second (rounded to 3 decimals)
      - durationSec: total duration in seconds
      - frameCount: estimated/reported total frame count
      - hasAudio: True if at least one audio stream is present
    """
    ffprobe = require_binary("ffprobe")
    if not video_path.exists():
        raise FileNotFoundError(f"Video file not found: {video_path}")

    cmd = [
        ffprobe,
        "-v",
        "error",
        "-print_format",
        "json",
        "-show_format",
        "-show_streams",
        str(video_path),
    ]
    result = subprocess.run(cmd, capture_output=True, text=True, check=True)
    payload = json.loads(result.stdout)

    streams = payload.get("streams", [])
    video_stream = next((s for s in streams if s.get("codec_type") == "video"), None)
    if video_stream is None:
        raise ValueError(f"No video stream found inside {video_path}")

    has_audio = any(s.get("codec_type") == "audio" for s in streams)

    width = int(video_stream.get("width", 1280))
    height = int(video_stream.get("height", 720))

    raw_rate = video_stream.get("avg_frame_rate") or video_stream.get("r_frame_rate") or "30/1"
    fps = round(_parse_ratio(raw_rate), 3)
    if fps <= 0:
        fps = 30.0

    # Prefer stream duration; fall back to container format duration
    duration_raw = video_stream.get("duration") or payload.get("format", {}).get("duration") or 0
    duration_sec = round(float(duration_raw), 3)

    nb_frames_raw = video_stream.get("nb_frames")
    if nb_frames_raw and str(nb_frames_raw).isdigit():
        frame_count = int(nb_frames_raw)
    else:
        frame_count = max(1, int(round(duration_sec * fps)))

    return {
        "fileName": video_path.name,
        "width": width,
        "height": height,
        "fps": fps,
        "durationSec": duration_sec,
        "frameCount": frame_count,
        "hasAudio": has_audio,
    }


def prepare_playback_video(source_path: Path, dest_name: Optional[str] = None, crf: int = 20) -> str:
    """
    Place a Remotion-friendly H.264 MP4 inside `public/video/` and return its
    relative public path (e.g. 'video/clip.mp4') for use with `staticFile()`.

    We re-encode with `yuv420p` and `+faststart` so seeking frame-by-frame in
    Remotion Studio and headless Chromium stays crisp and reliable.
    """
    ensure_dirs()
    ffmpeg = require_binary("ffmpeg")
    file_name = dest_name or f"{source_path.stem}.mp4"
    output_path = PUBLIC_VIDEO_DIR / file_name

    cmd = [
        ffmpeg,
        "-y",
        "-i",
        str(source_path),
        "-c:v",
        "libx264",
        "-preset",
        "fast",
        "-crf",
        str(crf),
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        "-c:a",
        "aac",
        "-b:a",
        "128k",
        str(output_path),
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    return f"video/{file_name}"


def extract_audio_wav(source_path: Path, out_wav: Path, sample_rate: int = 22050) -> bool:
    """
    Extract a mono PCM WAV track for Librosa analysis.
    Returns True if audio was extracted, or False if the clip has no audio stream.
    """
    meta = probe_video(source_path)
    if not meta["hasAudio"]:
        return False

    ffmpeg = require_binary("ffmpeg")
    out_wav.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        ffmpeg,
        "-y",
        "-i",
        str(source_path),
        "-vn",
        "-ac",
        "1",
        "-ar",
        str(sample_rate),
        "-acodec",
        "pcm_s16le",
        str(out_wav),
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    return True


def make_slowmo_clip(source_path: Path, output_path: Path, factor: float = 0.5) -> Path:
    """
    Create a slow-motion version of a video clip using FFmpeg `setpts` (and `atempo` if audio exists).
    Example: `factor=0.5` plays at half speed (2x longer duration).
    Used by the `sports` and `gaze` presets.
    """
    if factor <= 0 or factor > 1.0:
        raise ValueError("slow-mo factor must be between 0 (exclusive) and 1.0 (inclusive).")

    ffmpeg = require_binary("ffmpeg")
    pts_multiplier = 1.0 / factor
    output_path.parent.mkdir(parents=True, exist_ok=True)

    cmd = [
        ffmpeg,
        "-y",
        "-i",
        str(source_path),
        "-vf",
        f"setpts={pts_multiplier:.4f}*PTS",
        "-c:v",
        "libx264",
        "-preset",
        "fast",
        "-crf",
        "20",
        "-pix_fmt",
        "yuv420p",
        "-an",
        str(output_path),
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    return output_path


def make_rewind_clip(source_path: Path, output_path: Path) -> Path:
    """
    Create a reversed (rewind) copy of a video clip via FFmpeg's `reverse` filter.
    Keep source clips reasonably short because `reverse` buffers decoded frames in memory.
    Used by the `gaze` preset.
    """
    ffmpeg = require_binary("ffmpeg")
    output_path.parent.mkdir(parents=True, exist_ok=True)

    cmd = [
        ffmpeg,
        "-y",
        "-i",
        str(source_path),
        "-vf",
        "reverse",
        "-c:v",
        "libx264",
        "-preset",
        "fast",
        "-crf",
        "20",
        "-pix_fmt",
        "yuv420p",
        "-an",
        str(output_path),
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    return output_path


def write_json(path: Path, data: Any) -> Path:
    """Write formatted UTF-8 JSON to disk, creating parent directories if needed."""
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as handle:
        json.dump(data, handle, indent=2)
    return path


def build_default_cues(preset: str, duration_sec: float) -> Dict[str, Any]:
    """
    Generate friendly, editable starter cues tailored to the chosen preset.
    Users can modify `src/data/cues.json` anytime without re-running Python analysis.
    """
    end_sec = round(max(1.0, duration_sec), 2)
    mid_sec = round(end_sec * 0.5, 2)

    if preset == "face-audio":
        return {
            "preset": "face-audio",
            "title": "VOICE & EXPRESSION STUDY",
            "badgeLabel": "LIVE CAPTURE",
            "accentColor": "#38BDF8",
            "subtitles": [
                {
                    "startSec": 0.0,
                    "endSec": mid_sec,
                    "text": "Tracking subtle shifts in breath, gaze, and vocal warmth.",
                },
                {
                    "startSec": mid_sec,
                    "endSec": end_sec,
                    "text": "Every micro-expression leaves a quiet trace in the voice.",
                },
            ],
        }

    if preset == "sports":
        return {
            "preset": "sports",
            "title": "MOTION BREAKDOWN",
            "badgeLabel": "SLOW-MO",
            "accentColor": "#F59E0B",
            "headline": "Balance, timing, and follow-through in a single breath.",
            "phases": [
                {"startSec": 0.0, "endSec": mid_sec, "label": "SETUP"},
                {"startSec": mid_sec, "endSec": end_sec, "label": "RELEASE"},
            ],
            "tracks": ["POSTURE", "TIMING", "VELOCITY", "RELEASE"],
        }

    return {
        "preset": "gaze",
        "title": "GAZE & FOCUS STUDY",
        "badgeLabel": "3.0x EYE ZOOM",
        "accentColor": "#2563EB",
        "sourceLabel": "",
        "segments": [
            {"startSec": 0.0, "endSec": mid_sec, "label": "1x"},
            {"startSec": mid_sec, "endSec": end_sec, "label": "⅓x"},
        ],
    }


def ensure_default_cues(preset: str, duration_sec: float, overwrite: bool = False) -> Path:
    """
    Write `src/data/cues.json` only when it does not already exist (unless `overwrite=True`).
    This protects any hand-edited captions or titles when re-running extraction.
    """
    cues_path = DATA_DIR / "cues.json"
    if overwrite or not cues_path.exists():
        write_json(cues_path, build_default_cues(preset, duration_sec))
    return cues_path

