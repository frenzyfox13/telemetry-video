"""
analyze/extract_sports.py
=========================
Local CPU telemetry extractor for the `sports` preset (frame-by-frame action breakdown).

Uses:
  - MediaPipe Tasks API (`PoseLandmarker` lite model, auto-downloaded once into
    `analyze/models/pose_landmarker_lite.task` so future runs stay fully local).
  - OpenCV to read frames (downscaled internally to 960px wide for fast CPU pose
    tracking while the Remotion playback video stays full crisp resolution).

Key design details:
  - Tracks body landmarks and bounding box (for corner brackets), key joint
    callout point, recent motion arc trail points, and normalized velocity (0..1).
  - Marks `poseDetected=True/False` honestly on every frame so `SportsHUD.tsx`
    gracefully hides brackets during wide/scoped shots instead of floating boxes.

Where to customize:
  - Change `TRACK_JOINT_IDX` (default `16` = right wrist) to follow another joint.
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
LEFT_SHOULDER, RIGHT_SHOULDER = 11, 12
LEFT_WRIST, RIGHT_WRIST = 15, 16

TRACK_JOINT_IDX = RIGHT_WRIST
ARC_TRAIL_LENGTH = 16
DETECT_WIDTH = 960  # Internal resize for fast CPU pose inference (normalized coords stay exact)


def _ensure_pose_model() -> Path:
    """Download MediaPipe PoseLandmarker `.task` once into `analyze/models/`."""
    ensure_dirs()
    target = MODELS_DIR / "pose_landmarker_lite.task"
    if target.exists() and target.stat().st_size > 0:
        return target
    print("Downloading MediaPipe model: pose_landmarker_lite.task ...")
    urllib.request.urlretrieve(POSE_MODEL_URL, target)
    return target


def _ema_smooth(values: List[float], window: int = 5) -> List[float]:
    if not values or window <= 1:
        return values
    alpha = 2.0 / (window + 1.0)
    out = [round(values[0], 4)]
    prev = values[0]
    for v in values[1:]:
        curr = alpha * v + (1.0 - alpha) * prev
        out.append(round(curr, 4))
        prev = curr
    return out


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
    raw_frames_data: List[Dict[str, Any]] = []

    with mp_vision.PoseLandmarker.create_from_options(options) as detector:
        frame_idx = 0
        while True:
            ok, bgr_frame = cap.read()
            if not ok:
                break

            h, w = bgr_frame.shape[:2]
            if w > DETECT_WIDTH:
                new_h = max(2, int(round(h * (DETECT_WIDTH / w))))
                small = cv2.resize(bgr_frame, (DETECT_WIDTH, new_h), interpolation=cv2.INTER_AREA)
            else:
                small = bgr_frame

            rgb_frame = cv2.cvtColor(small, cv2.COLOR_BGR2RGB)
            mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_frame)
            timestamp_ms = int(round((frame_idx / fps) * 1000.0))
            result = detector.detect_for_video(mp_image, timestamp_ms)

            if result.pose_landmarks:
                lms = result.pose_landmarks[0]
                key = lms[TRACK_JOINT_IDX]
                xs = [p.x for p in lms if p.visibility > 0.35] or [p.x for p in lms]
                ys = [p.y for p in lms if p.visibility > 0.35] or [p.y for p in lms]
                x1 = max(0.02, min(xs) - 0.03)
                y1 = max(0.02, min(ys) - 0.04)
                x2 = min(0.98, max(xs) + 0.03)
                y2 = min(0.98, max(ys) + 0.04)
                box = {"x": round(x1, 4), "y": round(y1, 4), "w": round(x2 - x1, 4), "h": round(y2 - y1, 4)}
                raw_frames_data.append(
                    {
                        "poseDetected": True,
                        "box": box,
                        "cx": float(key.x),
                        "cy": float(key.y),
                    }
                )
            else:
                prev = raw_frames_data[-1] if raw_frames_data else None
                raw_frames_data.append(
                    {
                        "poseDetected": False,
                        "box": prev["box"] if prev else {"x": 0.25, "y": 0.16, "w": 0.25, "h": 0.65},
                        "cx": prev["cx"] if prev else 0.5,
                        "cy": prev["cy"] if prev else 0.45,
                    }
                )

            frame_idx += 1

    cap.release()

    total_frames = max(1, len(raw_frames_data))
    smooth_cx = _ema_smooth([d["cx"] for d in raw_frames_data], 5)
    smooth_cy = _ema_smooth([d["cy"] for d in raw_frames_data], 5)

    raw_vel: List[float] = [0.0]
    for i in range(1, total_frames):
        if raw_frames_data[i]["poseDetected"] and raw_frames_data[i - 1]["poseDetected"]:
            raw_vel.append(math.hypot(smooth_cx[i] - smooth_cx[i - 1], smooth_cy[i] - smooth_cy[i - 1]) * fps)
        else:
            raw_vel.append(0.18)
    peak_vel = max(max(raw_vel), 1e-4)

    frames: List[Dict[str, Any]] = []
    for idx in range(total_frames):
        trail: List[Dict[str, float]] = []
        if raw_frames_data[idx]["poseDetected"]:
            start = max(0, idx - ARC_TRAIL_LENGTH + 1)
            for j in range(start, idx + 1):
                if raw_frames_data[j]["poseDetected"]:
                    trail.append({"x": round(smooth_cx[j], 4), "y": round(smooth_cy[j], 4)})

        frames.append(
            {
                "frame": idx,
                "timeSec": round(idx / fps, 3),
                "poseDetected": raw_frames_data[idx]["poseDetected"],
                "box": raw_frames_data[idx]["box"],
                "callout": {"x": round(smooth_cx[idx], 4), "y": round(smooth_cy[idx], 4)},
                "trail": trail,
                "velocity": round(float(np.clip(raw_vel[idx] / peak_vel, 0.0, 1.0)), 3),
            }
        )

    duration_sec = round(total_frames / fps, 3)
    meta["frameCount"] = total_frames
    meta["durationSec"] = duration_sec

    t1 = round(duration_sec * 0.25, 2)
    t2 = round(duration_sec * 0.72, 2)
    segments = [
        {"startSec": 0.0, "endSec": t1, "label": "FRAME BY FRAME"},
        {"startSec": t1, "endSec": t2, "label": "OVERWATCH | LIVE"},
        {"startSec": t2, "endSec": duration_sec, "label": "REPLAY | 1x"},
    ]

    tracked = sum(1 for d in raw_frames_data if d["poseDetected"])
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
