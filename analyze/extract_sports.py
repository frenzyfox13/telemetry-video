"""
analyze/extract_sports.py
=========================
Local CPU telemetry extractor for the `sports` preset (frame-by-frame action breakdown).

Uses:
  - MediaPipe Tasks API (`PoseLandmarker` lite model, auto-downloaded once into
    `analyze/models/pose_landmarker_lite.task` so future runs stay fully local).
  - OpenCV to read frames and build optional slow-motion + 1x replay timeline.

What it writes to `src/data/telemetry.json`:
  - `meta`: width, height, fps, durationSec, frameCount, public `videoSrc`
  - `segments`: phase pill labels (`FRAME BY FRAME` -> `REPLAY | 1x`)
  - `frames`: per-frame athlete bounding box (for corner brackets), key joint
    callout point, recent motion arc trail points, and normalized velocity (0..1)
    for the 4 waveform commentary tracks.
  - Linear interpolation fills any brief frames where PoseLandmarker loses lock.

Where to customize:
  - Change `TRACK_JOINT_IDX` (default `16` = right wrist) to follow another joint
    (e.g. `15` left wrist, `28` right ankle, `27` left ankle).
  - Adjust `ARC_TRAIL_LENGTH` to make motion trails longer or shorter.
"""

from __future__ import annotations

import math
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import cv2
import mediapipe as mp
import numpy as np
from mediapipe.tasks import python as mp_python
from mediapipe.tasks.python import vision as mp_vision

from analyze.common import (
    MODELS_DIR,
    ensure_dirs,
    probe_video,
)

POSE_MODEL_URL = (
    "https://storage.googleapis.com/mediapipe-models/pose_landmarker/"
    "pose_landmarker_lite/float16/1/pose_landmarker_lite.task"
)

# MediaPipe Pose landmark indices
NOSE = 0
LEFT_SHOULDER, RIGHT_SHOULDER = 11, 12
LEFT_WRIST, RIGHT_WRIST = 15, 16
LEFT_HIP, RIGHT_HIP = 23, 24
LEFT_KNEE, RIGHT_KNEE = 25, 26
LEFT_ANKLE, RIGHT_ANKLE = 27, 28

TRACK_JOINT_IDX = RIGHT_WRIST
ARC_TRAIL_LENGTH = 16


def _ensure_pose_model() -> Path:
    """Download MediaPipe PoseLandmarker `.task` once into `analyze/models/`."""
    ensure_dirs()
    target = MODELS_DIR / "pose_landmarker_lite.task"
    if target.exists() and target.stat().st_size > 0:
        return target
    print("Downloading MediaPipe model: pose_landmarker_lite.task ...")
    urllib.request.urlretrieve(POSE_MODEL_URL, target)
    return target


def _interpolate_missing(values: List[Optional[Tuple[float, float]]]) -> List[Tuple[float, float]]:
    """Fill missing `(x, y)` keypoints smoothly by linear interpolation between valid frames."""
    n = len(values)
    valid_idxs = [i for i, v in enumerate(values) if v is not None]
    if not valid_idxs:
        return [(0.5, 0.5)] * n

    result: List[Tuple[float, float]] = [(0.5, 0.5)] * n
    for i in range(n):
        if values[i] is not None:
            result[i] = values[i]  # type: ignore[assignment]
            continue

        prev_idx = next((k for k in reversed(valid_idxs) if k < i), None)
        next_idx = next((k for k in valid_idxs if k > i), None)

        if prev_idx is None:
            result[i] = values[next_idx]  # type: ignore[assignment]
        elif next_idx is None:
            result[i] = values[prev_idx]  # type: ignore[assignment]
        else:
            t = (i - prev_idx) / max(1, next_idx - prev_idx)
            px, py = values[prev_idx]  # type: ignore[misc]
            nx, ny = values[next_idx]  # type: ignore[misc]
            result[i] = (px + (nx - px) * t, py + (ny - py) * t)
    return result


def extract_sports(video_path: Path, video_src: str) -> Dict[str, Any]:
    """
    Main entry point called by `run.py`.
    Returns a JSON-serializable telemetry dictionary for `SportsHUD.tsx`.
    """
    ensure_dirs()
    meta = probe_video(video_path)
    meta["videoSrc"] = video_src

    model_path = _ensure_pose_model()
    options = mp_vision.PoseLandmarkerOptions(
        base_options=mp_python.BaseOptions(model_asset_path=str(model_path)),
        running_mode=mp_vision.RunningMode.VIDEO,
        num_poses=1,
    )

    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise RuntimeError(f"OpenCV could not open video: {video_path}")

    fps = float(meta["fps"])
    raw_joints: List[Optional[Tuple[float, float]]] = []
    raw_boxes: List[Optional[Dict[str, float]]] = []
    detected_flags: List[bool] = []

    with mp_vision.PoseLandmarker.create_from_options(options) as detector:
        frame_idx = 0
        while True:
            ok, bgr_frame = cap.read()
            if not ok:
                break

            rgb_frame = cv2.cvtColor(bgr_frame, cv2.COLOR_BGR2RGB)
            mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_frame)
            timestamp_ms = int(round((frame_idx / fps) * 1000.0))
            result = detector.detect_for_video(mp_image, timestamp_ms)

            if result.pose_landmarks:
                lms = result.pose_landmarks[0]
                key = lms[TRACK_JOINT_IDX]
                raw_joints.append((float(key.x), float(key.y)))

                xs = [p.x for p in lms if p.visibility > 0.25] or [p.x for p in lms]
                ys = [p.y for p in lms if p.visibility > 0.25] or [p.y for p in lms]
                x1 = max(0.02, min(xs) - 0.04)
                y1 = max(0.02, min(ys) - 0.05)
                x2 = min(0.98, max(xs) + 0.04)
                y2 = min(0.98, max(ys) + 0.05)
                raw_boxes.append({"x": round(x1, 4), "y": round(y1, 4), "w": round(x2 - x1, 4), "h": round(y2 - y1, 4)})
                detected_flags.append(True)
            else:
                raw_joints.append(None)
                raw_boxes.append(None)
                detected_flags.append(False)

            frame_idx += 1

    cap.release()

    total_frames = max(1, len(raw_joints))
    interp_joints = _interpolate_missing(raw_joints)

    # Hold nearest box if momentarily dropped
    last_box = {"x": 0.28, "y": 0.14, "w": 0.44, "h": 0.72}
    boxes: List[Dict[str, float]] = []
    for b in raw_boxes:
        if b is not None:
            last_box = b
        boxes.append(last_box)

    # Compute normalized velocity magnitude (0..1) from frame-to-frame joint movement
    raw_vel: List[float] = [0.0]
    for i in range(1, total_frames):
        dx = interp_joints[i][0] - interp_joints[i - 1][0]
        dy = interp_joints[i][1] - interp_joints[i - 1][1]
        raw_vel.append(math.hypot(dx, dy) * fps)
    peak_vel = max(max(raw_vel), 1e-4)

    frames: List[Dict[str, Any]] = []
    for idx in range(total_frames):
        trail_start = max(0, idx - ARC_TRAIL_LENGTH + 1)
        trail = [
            {"x": round(interp_joints[j][0], 4), "y": round(interp_joints[j][1], 4)}
            for j in range(trail_start, idx + 1)
        ]
        frames.append(
            {
                "frame": idx,
                "timeSec": round(idx / fps, 3),
                "poseDetected": detected_flags[idx],
                "box": boxes[idx],
                "callout": {"x": round(interp_joints[idx][0], 4), "y": round(interp_joints[idx][1], 4)},
                "trail": trail,
                "velocity": round(float(np.clip(raw_vel[idx] / peak_vel, 0.0, 1.0)), 3),
            }
        )

    duration_sec = round(total_frames / fps, 3)
    meta["frameCount"] = total_frames
    meta["durationSec"] = duration_sec

    mid_sec = round(duration_sec * 0.5, 2)
    segments = [
        {"startSec": 0.0, "endSec": mid_sec, "label": "FRAME BY FRAME"},
        {"startSec": mid_sec, "endSec": duration_sec, "label": "REPLAY | 1x"},
    ]

    tracked = sum(1 for d in detected_flags if d)
    return {
        "preset": "sports",
        "meta": meta,
        "segments": segments,
        "frames": frames,
        "summary": {
            "trackedFrames": tracked,
            "totalFrames": total_frames,
            "trackingCoveragePct": round((tracked / total_frames) * 100.0, 1),
        },
    }

