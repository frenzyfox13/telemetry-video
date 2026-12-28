"""
analyze/extract_gaze.py
=======================
Local CPU telemetry extractor for the `gaze` preset (light-mode 3-phase breakdown).

What it builds:
  1. Tracks iris/eye landmarks using MediaPipe FaceLandmarker (`num_faces=2` so
     side-by-side interviews stay locked strictly on `--subject left|right|auto`).
  2. REAL eye + head gaze vector (NEVER pinned to the other person's face):
       - Combines normalized iris offset inside the eye socket (`468` / `473`)
         with head pitch/yaw (nose tip `1` relative to the eye midpoint & chin/forehead).
       - Projects the sightline ray straight outward from the tracked eye at that
         angle — so when the subject looks DOWN, the ray clearly drops DOWN!
  3. Blink-aware hold: computes Eye Aspect Ratio (EAR) from upper/lower eyelids;
     whenever the eye is mostly closed (`EAR < BLINK_EAR_THRESHOLD`), holds the
     last valid gaze vector & iris coordinates instead of dropping wildly.
  4. 5-frame EMA smoothing on both the sightline ray endpoint and the Horizontal /
     Vertical eye-movement curves so motion glides naturally.
  5. Exact iris-in-crop coordinates (`irisInCrop`) using whichever eye is closest
     to the camera (`468` or `473` — largest visible eye width), never the inner corner.
  6. NO hardcoded duration cap: defaults to the FULL input video length!
     Optional CLI flags control trimming (`max_seconds`), replay window
     (`slowmo_start`, `slowmo_duration`), or `no_replay=True` (1x only).

Where to customize:
  - Tune `BLINK_EAR_THRESHOLD`, `EMA_WINDOW`, `RAY_LENGTH`, or head/iris weights below.
"""

from __future__ import annotations

import math
import subprocess
import tempfile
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
    PUBLIC_VIDEO_DIR,
    ensure_dirs,
    probe_video,
    require_binary,
)

FACE_MODEL_URL = (
    "https://storage.googleapis.com/mediapipe-models/face_landmarker/"
    "face_landmarker/float16/1/face_landmarker.task"
)

# MediaPipe 478-point FaceLandmarker indices
LEFT_IRIS = 468
LEFT_EYE_OUTER, LEFT_EYE_INNER = 33, 133
LEFT_EYE_TOP, LEFT_EYE_BOTTOM = 159, 145

RIGHT_IRIS = 473
RIGHT_EYE_INNER, RIGHT_EYE_OUTER = 362, 263
RIGHT_EYE_TOP, RIGHT_EYE_BOTTOM = 386, 374

# Head orientation reference landmarks
NOSE_TIP = 1
FOREHEAD_TOP = 10
CHIN_BOTTOM = 152

# Visual & tracking defaults (easy to tweak)
EYE_ZOOM_FACTOR = 3.0
EYE_PANEL_W = 384
EYE_PANEL_H = 202
EMA_WINDOW = 5
BLINK_EAR_THRESHOLD = 0.17
THUMB_COUNT = 12
RAY_LENGTH_NORM = 0.35  # Sightline ray length as a fraction of frame width (+25% longer reach)


def _ensure_face_model() -> Path:
    """Download MediaPipe FaceLandmarker `.task` once into `analyze/models/`."""
    ensure_dirs()
    target = MODELS_DIR / "face_landmarker.task"
    if target.exists() and target.stat().st_size > 0:
        return target
    print("Downloading MediaPipe model: face_landmarker.task ...")
    urllib.request.urlretrieve(FACE_MODEL_URL, target)
    return target


def _face_center_x(lms: List[Any]) -> float:
    return (lms[LEFT_EYE_OUTER].x + lms[RIGHT_EYE_OUTER].x) * 0.5


def _pick_subject_face(face_landmarks_list: List[List[Any]], subject: str) -> Optional[List[Any]]:
    """
    Pick the tracked person strictly on the requested side of the frame so the
    tracker never jumps across to another person if they momentarily blink/turn.
    """
    if not face_landmarks_list:
        return None

    if subject == "left":
        candidates = [l for l in face_landmarks_list if _face_center_x(l) <= 0.52]
        return min(candidates, key=_face_center_x) if candidates else None

    if subject == "right":
        candidates = [l for l in face_landmarks_list if _face_center_x(l) >= 0.48]
        return max(candidates, key=_face_center_x) if candidates else None

    return max(face_landmarks_list, key=lambda l: abs(l[RIGHT_EYE_OUTER].x - l[LEFT_EYE_OUTER].x))


def _dist_px(a: Any, b: Any, width: int, height: int) -> float:
    return math.hypot((a.x - b.x) * width, (a.y - b.y) * height)


def _compute_ear(lms: List[Any], width: int, height: int) -> float:
    """Average Eye Aspect Ratio (EAR) across both eyes for blink detection."""
    left_v = _dist_px(lms[LEFT_EYE_TOP], lms[LEFT_EYE_BOTTOM], width, height)
    left_h = max(1e-5, _dist_px(lms[LEFT_EYE_INNER], lms[LEFT_EYE_OUTER], width, height))
    right_v = _dist_px(lms[RIGHT_EYE_TOP], lms[RIGHT_EYE_BOTTOM], width, height)
    right_h = max(1e-5, _dist_px(lms[RIGHT_EYE_INNER], lms[RIGHT_EYE_OUTER], width, height))
    return ((left_v / left_h) + (right_v / right_h)) * 0.5


def _eye_gaze_offset(
    lms: List[Any],
    iris_idx: int,
    outer_idx: int,
    inner_idx: int,
    top_idx: int,
    bottom_idx: int,
) -> Tuple[float, float]:
    """Normalized iris offset inside a single eye socket (-1..+1)."""
    iris = lms[iris_idx]
    min_x = min(lms[outer_idx].x, lms[inner_idx].x)
    max_x = max(lms[outer_idx].x, lms[inner_idx].x)
    min_y = min(lms[top_idx].y, lms[bottom_idx].y)
    max_y = max(lms[top_idx].y, lms[bottom_idx].y)

    span_x = max(1e-5, max_x - min_x)
    span_y = max(1e-5, max_y - min_y)

    nx = ((iris.x - min_x) / span_x - 0.5) * 2.0
    ny = ((iris.y - min_y) / span_y - 0.5) * 2.0
    return float(np.clip(nx, -1.0, 1.0)), float(np.clip(ny, -1.0, 1.0))


def _head_pose_offset(lms: List[Any]) -> Tuple[float, float]:
    """
    Lightweight 2D head yaw & pitch estimate from nose tip relative to the eye
    midpoint and face height:
      - yaw   (-1 left  .. +1 right)
      - pitch (-1 up    .. +1 down)
    """
    eye_mid_x = (lms[LEFT_EYE_OUTER].x + lms[RIGHT_EYE_OUTER].x) * 0.5
    eye_mid_y = (lms[LEFT_EYE_OUTER].y + lms[RIGHT_EYE_OUTER].y) * 0.5
    face_w = max(1e-5, abs(lms[RIGHT_EYE_OUTER].x - lms[LEFT_EYE_OUTER].x))
    face_h = max(1e-5, abs(lms[CHIN_BOTTOM].y - lms[FOREHEAD_TOP].y))

    nose = lms[NOSE_TIP]
    yaw = ((nose.x - eye_mid_x) / face_w) * 2.6
    # Neutral nose-to-eye vertical ratio sits around ~0.31 of forehead-to-chin height
    pitch = (((nose.y - eye_mid_y) / face_h) - 0.30) * 6.5
    return float(np.clip(yaw, -1.0, 1.0)), float(np.clip(pitch, -1.0, 1.0))


def _ema_smooth(values: List[float], window: int = EMA_WINDOW) -> List[float]:
    """Smooth exponential moving average (`alpha = 2 / (window + 1)`)."""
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


def _crop_bounds(
    center_x_px: float,
    center_y_px: float,
    crop_w: int,
    crop_h: int,
    frame_w: int,
    frame_h: int,
) -> Tuple[int, int, int, int]:
    """Compute clamped integer crop rectangle inside the source frame."""
    x1 = int(round(center_x_px - crop_w / 2))
    y1 = int(round(center_y_px - crop_h / 2))
    x1 = max(0, min(max(0, frame_w - crop_w), x1))
    y1 = max(0, min(max(0, frame_h - crop_h), y1))
    x2 = min(frame_w, x1 + crop_w)
    y2 = min(frame_h, y1 + crop_h)
    return x1, y1, x2, y2


def _crop_eye_region(frame_bgr: np.ndarray, bounds: Tuple[int, int, int, int]) -> np.ndarray:
    """Extract the clamped eye-region crop resized cleanly to the dashboard card."""
    x1, y1, x2, y2 = bounds
    patch = frame_bgr[y1:y2, x1:x2]
    if patch.size == 0:
        return np.zeros((EYE_PANEL_H, EYE_PANEL_W, 3), dtype=np.uint8)
    return cv2.resize(patch, (EYE_PANEL_W, EYE_PANEL_H), interpolation=cv2.INTER_CUBIC)


def _encode_h264(
    raw_mp4: Path,
    final_mp4: Path,
    audio_source: Optional[Path] = None,
    phase1_sec: float = 0.0,
    total_sec: float = 0.0,
) -> None:
    """Encode raw OpenCV video into Remotion-friendly H.264 (`yuv420p`, `+faststart`)."""
    ffmpeg = require_binary("ffmpeg")
    if audio_source is not None and phase1_sec > 0:
        cmd = [
            ffmpeg,
            "-y",
            "-i",
            str(raw_mp4),
            "-i",
            str(audio_source),
            "-filter_complex",
            f"[1:a]atrim=0:{phase1_sec:.3f},asetpts=PTS-STARTPTS,apad=whole_dur={total_sec:.3f}[aout]",
            "-map",
            "0:v:0",
            "-map",
            "[aout]",
            "-c:v",
            "libx264",
            "-preset",
            "fast",
            "-crf",
            "20",
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            "-c:a",
            "aac",
            "-b:a",
            "128k",
            "-shortest",
            str(final_mp4),
        ]
    else:
        cmd = [
            ffmpeg,
            "-y",
            "-i",
            str(raw_mp4),
            "-c:v",
            "libx264",
            "-preset",
            "fast",
            "-crf",
            "20",
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            "-an",
            str(final_mp4),
        ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)


def _save_thumbnails(base_frames: List[np.ndarray], clip_stem: str) -> List[str]:
    """Save `THUMB_COUNT` evenly spaced thumbnails from the Phase-1 timeline."""
    thumb_dir = PUBLIC_VIDEO_DIR / "thumbs"
    thumb_dir.mkdir(parents=True, exist_ok=True)
    for old in thumb_dir.glob(f"{clip_stem}_t*.jpg"):
        old.unlink(missing_ok=True)

    total = len(base_frames)
    if total == 0:
        return []

    count = max(1, min(THUMB_COUNT, total))
    indices = [int(round(i * max(0, total - 1) / max(1, count - 1))) for i in range(count)]
    thumb_paths: List[str] = []

    for slot, idx in enumerate(indices):
        small = cv2.resize(base_frames[idx], (160, 80), interpolation=cv2.INTER_AREA)
        out_name = f"{clip_stem}_t{slot:02d}.jpg"
        cv2.imwrite(str(thumb_dir / out_name), small, [int(cv2.IMWRITE_JPEG_QUALITY), 85])
        thumb_paths.append(f"video/thumbs/{out_name}")

    return thumb_paths


def extract_gaze(
    video_path: Path,
    video_src: str,
    subject: str = "left",
    max_seconds: Optional[float] = None,
    slowmo_start: Optional[float] = None,
    slowmo_duration: float = 1.6,
    no_replay: bool = False,
) -> Dict[str, Any]:
    """
    Main entry point called by `run.py`.
    Defaults to the FULL video length (`max_seconds=None`).
    """
    ensure_dirs()
    meta = probe_video(video_path)
    fps = float(meta["fps"])
    width = int(meta["width"])
    height = int(meta["height"])
    clip_stem = video_path.stem

    # Read full video unless `--max-seconds` was explicitly provided
    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise RuntimeError(f"OpenCV could not open video: {video_path}")

    max_frames = int(round(max_seconds * fps)) if max_seconds and max_seconds > 0 else None
    base_frames: List[np.ndarray] = []
    while True:
        if max_frames is not None and len(base_frames) >= max_frames:
            break
        ok, bgr_frame = cap.read()
        if not ok:
            break
        base_frames.append(bgr_frame)
    cap.release()

    if not base_frames:
        raise RuntimeError(f"No frames could be read from {video_path}")

    n_phase1 = len(base_frames)
    phase1_dur = n_phase1 / fps

    # Pick which key moment gets `◄◄ Rewind` + `⅓x` replay
    if slowmo_start is None:
        key_start_sec = max(0.0, phase1_dur - slowmo_duration)
    else:
        key_start_sec = max(0.0, min(phase1_dur - 0.5, slowmo_start))
    key_start = int(round(key_start_sec * fps))
    key_end = min(n_phase1, int(round((key_start_sec + max(0.5, slowmo_duration)) * fps)))
    if key_end <= key_start:
        key_start = max(0, n_phase1 - max(15, int(round(1.5 * fps))))
        key_end = n_phase1

    model_path = _ensure_face_model()
    options = mp_vision.FaceLandmarkerOptions(
        base_options=mp_python.BaseOptions(model_asset_path=str(model_path)),
        running_mode=mp_vision.RunningMode.VIDEO,
        num_faces=2,
        output_face_blendshapes=False,
        output_facial_transformation_matrixes=False,
    )

    last_eye_center_px = (width * (0.28 if subject == "left" else 0.72), height * 0.28)
    last_crop_w = max(96, int(round(width / EYE_ZOOM_FACTOR * 0.55)))
    last_crop_h = max(48, int(round(last_crop_w * (EYE_PANEL_H / EYE_PANEL_W))))
    last_valid_iris: Optional[Dict[str, float]] = None
    last_valid_left_iris: Optional[Dict[str, float]] = None
    last_valid_right_iris: Optional[Dict[str, float]] = None
    last_valid_gaze = (0.0, 0.0)
    last_valid_head = (0.0, 0.0)
    blink_frames_held = 0

    base_telemetry: List[Dict[str, Any]] = []
    with mp_vision.FaceLandmarker.create_from_options(options) as detector:
        for idx, bgr_frame in enumerate(base_frames):
            rgb_frame = cv2.cvtColor(bgr_frame, cv2.COLOR_BGR2RGB)
            mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_frame)
            timestamp_ms = int(round((idx / fps) * 1000.0))
            result = detector.detect_for_video(mp_image, timestamp_ms)

            lms = _pick_subject_face(result.face_landmarks or [], subject)

            if lms is not None:
                ear = _compute_ear(lms, width, height)
                is_blink = ear < BLINK_EAR_THRESHOLD

                left_iris_raw = lms[LEFT_IRIS]
                right_iris_raw = lms[RIGHT_IRIS]

                # Pick the eye closest to the camera (larger visible horizontal eye span)
                left_span = _dist_px(lms[LEFT_EYE_OUTER], lms[LEFT_EYE_INNER], width, height)
                right_span = _dist_px(lms[RIGHT_EYE_OUTER], lms[RIGHT_EYE_INNER], width, height)
                camera_iris = left_iris_raw if left_span >= right_span else right_iris_raw

                eye_mid_x = (left_iris_raw.x + right_iris_raw.x) * 0.5
                eye_mid_y = (left_iris_raw.y + right_iris_raw.y) * 0.5
                eye_span_px = abs(lms[RIGHT_EYE_OUTER].x - lms[LEFT_EYE_OUTER].x) * width
                crop_w = max(84, min(width, int(round(eye_span_px * 1.95))))
                crop_h = max(44, min(height, int(round(crop_w * (EYE_PANEL_H / EYE_PANEL_W)))))
                last_eye_center_px = (eye_mid_x * width, eye_mid_y * height)
                last_crop_w, last_crop_h = crop_w, crop_h

                if not is_blink or last_valid_iris is None:
                    lx, ly = _eye_gaze_offset(
                        lms, LEFT_IRIS, LEFT_EYE_OUTER, LEFT_EYE_INNER, LEFT_EYE_TOP, LEFT_EYE_BOTTOM
                    )
                    rx, ry = _eye_gaze_offset(
                        lms, RIGHT_IRIS, RIGHT_EYE_OUTER, RIGHT_EYE_INNER, RIGHT_EYE_TOP, RIGHT_EYE_BOTTOM
                    )
                    iris_gx, iris_gy = (lx + rx) * 0.5, (ly + ry) * 0.5
                    head_yaw, head_pitch = _head_pose_offset(lms)

                    # Combine iris offset + head pose into real horizontal/vertical direction
                    combined_x = float(np.clip(iris_gx * 0.65 + head_yaw * 0.55, -1.0, 1.0))
                    combined_y = float(np.clip(iris_gy * 0.60 + head_pitch * 0.60, -1.0, 1.0))

                    last_valid_gaze = (iris_gx, iris_gy)
                    last_valid_head = (head_yaw, head_pitch)
                    last_valid_left_iris = {"x": round(float(left_iris_raw.x), 4), "y": round(float(left_iris_raw.y), 4)}
                    last_valid_right_iris = {"x": round(float(right_iris_raw.x), 4), "y": round(float(right_iris_raw.y), 4)}
                    last_valid_iris = {"x": round(float(camera_iris.x), 4), "y": round(float(camera_iris.y), 4)}
                else:
                    blink_frames_held += 1
                    iris_gx, iris_gy = last_valid_gaze
                    head_yaw, head_pitch = last_valid_head
                    combined_x = float(np.clip(iris_gx * 0.65 + head_yaw * 0.55, -1.0, 1.0))
                    combined_y = float(np.clip(iris_gy * 0.60 + head_pitch * 0.60, -1.0, 1.0))

                # Project sightline STRAIGHT outward from the tracked iris at the real gaze angle
                # Keep a small forward bias along X when gaze is near-neutral so the ray reads clearly
                dx = combined_x if abs(combined_x) > 0.08 else (0.35 if subject == "left" else -0.35)
                dy = combined_y
                mag = max(0.25, math.hypot(dx, dy))
                ux, uy = dx / mag, dy / mag
                aspect = width / max(1, height)

                tx = float(np.clip(last_valid_iris["x"] + ux * RAY_LENGTH_NORM, 0.05, 0.95))
                ty = float(np.clip(last_valid_iris["y"] + uy * RAY_LENGTH_NORM * aspect, 0.06, 0.92))

                base_telemetry.append(
                    {
                        "faceDetected": True,
                        "isBlink": is_blink,
                        "leftIris": last_valid_left_iris,
                        "rightIris": last_valid_right_iris,
                        "eyeCenter": last_valid_iris,
                        "gazeX": round(combined_x, 4),
                        "gazeY": round(combined_y, 4),
                        "targetRawX": tx,
                        "targetRawY": ty,
                        "cropCenterPx": [round(last_eye_center_px[0], 1), round(last_eye_center_px[1], 1)],
                        "cropSizePx": [last_crop_w, last_crop_h],
                    }
                )
            else:
                prev = base_telemetry[-1] if base_telemetry else None
                base_telemetry.append(
                    {
                        "faceDetected": bool(prev and prev["faceDetected"]),
                        "isBlink": True,
                        "leftIris": prev["leftIris"] if prev else None,
                        "rightIris": prev["rightIris"] if prev else None,
                        "eyeCenter": prev["eyeCenter"] if prev else {"x": round(last_eye_center_px[0] / width, 4), "y": round(last_eye_center_px[1] / height, 4)},
                        "gazeX": prev["gazeX"] if prev else 0.0,
                        "gazeY": prev["gazeY"] if prev else 0.0,
                        "targetRawX": prev["targetRawX"] if prev else (0.55 if subject == "left" else 0.45),
                        "targetRawY": prev["targetRawY"] if prev else 0.35,
                        "cropCenterPx": [round(last_eye_center_px[0], 1), round(last_eye_center_px[1], 1)],
                        "cropSizePx": [last_crop_w, last_crop_h],
                    }
                )

    # Auto-calibrate neutral vertical pitch/gaze from the clip's own median
    # (works on any camera angle or face shape so neutral stays level and looking DOWN drops DOWN!)
    raw_gy_vals = [f["gazeY"] for f in base_telemetry if f["faceDetected"]]
    neutral_y = float(np.median(raw_gy_vals)) if raw_gy_vals else 0.0
    aspect = width / max(1, height)
    for entry in base_telemetry:
        calibrated_y = float(np.clip(entry["gazeY"] - neutral_y, -1.0, 1.0))
        entry["gazeY"] = round(calibrated_y, 4)

        dx = entry["gazeX"] if abs(entry["gazeX"]) > 0.08 else (0.35 if subject == "left" else -0.35)
        dy = calibrated_y * 1.15
        mag = max(0.25, math.hypot(dx, dy))
        ux, uy = dx / mag, dy / mag
        tx = float(np.clip(entry["eyeCenter"]["x"] + ux * RAY_LENGTH_NORM, 0.05, 0.95))
        ty = float(np.clip(entry["eyeCenter"]["y"] + uy * RAY_LENGTH_NORM * aspect, 0.06, 0.92))
        entry["targetRawX"] = tx
        entry["targetRawY"] = ty

    # Smooth curves & sightline endpoints with a 5-frame EMA
    smooth_gx = _ema_smooth([f["gazeX"] for f in base_telemetry], EMA_WINDOW)
    smooth_gy = _ema_smooth([f["gazeY"] for f in base_telemetry], EMA_WINDOW)
    smooth_tx = _ema_smooth([f["targetRawX"] for f in base_telemetry], EMA_WINDOW)
    smooth_ty = _ema_smooth([f["targetRawY"] for f in base_telemetry], EMA_WINDOW)
    smooth_ex = _ema_smooth([f["eyeCenter"]["x"] for f in base_telemetry], EMA_WINDOW)
    smooth_ey = _ema_smooth([f["eyeCenter"]["y"] for f in base_telemetry], EMA_WINDOW)
    smooth_cx = _ema_smooth([f["cropCenterPx"][0] for f in base_telemetry], EMA_WINDOW)
    smooth_cy = _ema_smooth([f["cropCenterPx"][1] for f in base_telemetry], EMA_WINDOW)

    for idx, entry in enumerate(base_telemetry):
        entry["gazeX"] = smooth_gx[idx]
        entry["gazeY"] = smooth_gy[idx]
        entry["eyeCenter"] = {"x": smooth_ex[idx], "y": smooth_ey[idx]}
        entry["targetPoint"] = {"x": smooth_tx[idx], "y": smooth_ty[idx]}
        entry["cropCenterPx"] = [smooth_cx[idx], smooth_cy[idx]]

        cw, ch = entry["cropSizePx"]
        x1, y1, x2, y2 = _crop_bounds(smooth_cx[idx], smooth_cy[idx], cw, ch, width, height)
        ix = float(np.clip((smooth_ex[idx] * width - x1) / max(1, x2 - x1), 0.08, 0.92))
        iy = float(np.clip((smooth_ey[idx] * height - y1) / max(1, y2 - y1), 0.12, 0.88))
        entry["irisInCrop"] = {"x": round(ix, 4), "y": round(iy, 4)}
        entry["cropBounds"] = (x1, y1, x2, y2)

    # Composite timeline: either 1x only (`--no-replay`) or 1x -> Rewind -> ⅓x on the key moment
    phase1_indices = list(range(n_phase1))
    if no_replay:
        composite_indices = phase1_indices
        segments = [{"startSec": 0.0, "endSec": round(n_phase1 / fps, 3), "label": "1x"}]
    else:
        rewind_indices = list(range(key_end - 1, key_start - 1, -2))
        slowmo_indices: List[int] = []
        for src_idx in range(key_start, key_end):
            slowmo_indices.extend([src_idx, src_idx, src_idx])
        composite_indices = phase1_indices + rewind_indices + slowmo_indices
        phase1_end_sec = round(len(phase1_indices) / fps, 3)
        rewind_end_sec = round((len(phase1_indices) + len(rewind_indices)) / fps, 3)
        total_sec_tmp = round(len(composite_indices) / fps, 3)
        segments = [
            {"startSec": 0.0, "endSec": phase1_end_sec, "label": "1x"},
            {"startSec": phase1_end_sec, "endSec": rewind_end_sec, "label": "Rewind"},
            {"startSec": rewind_end_sec, "endSec": total_sec_tmp, "label": "⅓x"},
        ]

    total_frames = len(composite_indices)
    total_sec = round(total_frames / fps, 3)
    phase1_end_sec = round(len(phase1_indices) / fps, 3)

    final_main_path = PUBLIC_VIDEO_DIR / f"{clip_stem}.mp4"
    final_zoom_path = PUBLIC_VIDEO_DIR / f"{clip_stem}_eye_zoom.mp4"
    fourcc = cv2.VideoWriter_fourcc(*"mp4v")

    with tempfile.TemporaryDirectory() as tmp_dir:
        raw_main = Path(tmp_dir) / "main_raw.mp4"
        raw_zoom = Path(tmp_dir) / "zoom_raw.mp4"
        main_writer = cv2.VideoWriter(str(raw_main), fourcc, fps, (width, height))
        zoom_writer = cv2.VideoWriter(str(raw_zoom), fourcc, fps, (EYE_PANEL_W, EYE_PANEL_H))

        for src_idx in composite_indices:
            frame_bgr = base_frames[src_idx]
            main_writer.write(frame_bgr)
            zoom_writer.write(_crop_eye_region(frame_bgr, base_telemetry[src_idx]["cropBounds"]))

        main_writer.release()
        zoom_writer.release()

        audio_src = video_path if meta["hasAudio"] else None
        _encode_h264(raw_main, final_main_path, audio_source=audio_src, phase1_sec=phase1_end_sec, total_sec=total_sec)
        _encode_h264(raw_zoom, final_zoom_path)

    thumbnails = _save_thumbnails(base_frames, clip_stem)

    final_frames: List[Dict[str, Any]] = []
    for out_idx, src_idx in enumerate(composite_indices):
        info = base_telemetry[src_idx]
        final_frames.append(
            {
                "frame": out_idx,
                "timeSec": round(out_idx / fps, 3),
                "sourceFrame": src_idx,
                "sourceTimeSec": round(src_idx / fps, 3),
                "faceDetected": info["faceDetected"],
                "isBlink": info["isBlink"],
                "leftIris": info["leftIris"],
                "rightIris": info["rightIris"],
                "eyeCenter": info["eyeCenter"],
                "irisInCrop": info["irisInCrop"],
                "gazeX": info["gazeX"],
                "gazeY": info["gazeY"],
                "targetPoint": info["targetPoint"],
            }
        )

    detected_count = sum(1 for f in final_frames if f["faceDetected"])
    meta["videoSrc"] = f"video/{final_main_path.name}"
    meta["frameCount"] = total_frames
    meta["durationSec"] = total_sec

    return {
        "preset": "gaze",
        "subject": subject,
        "meta": meta,
        "eyeZoomSrc": f"video/{final_zoom_path.name}",
        "eyeZoomFactor": EYE_ZOOM_FACTOR,
        "thumbnails": thumbnails,
        "segments": segments,
        "chartHorizontal": smooth_gx,
        "chartVertical": smooth_gy,
        "chartTotalFrames": n_phase1,
        "frames": final_frames,
        "summary": {
            "trackedFrames": detected_count,
            "totalFrames": total_frames,
            "trackingCoveragePct": round((detected_count / max(1, total_frames)) * 100.0, 1),
            "blinkFramesHeld": blink_frames_held,
        },
    }
