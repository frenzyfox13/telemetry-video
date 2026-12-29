"""
analyze/extract_on_the_record.py
================================
Local CPU extractor for the `on-the-record` editorial broadcast preset.

What this script measures (real signals only — zero invented numbers):
  1. Per-frame **audio loudness (dBFS)** from the clip's real audio track using
     Librosa/NumPy RMS energy. Smoothed lightly so the analog needle meter moves
     smoothly instead of flickering.
  2. Center-speaker **face mesh & head angles** using MediaPipe Tasks
     `FaceLandmarker` (478 landmarks). Strictly locks onto the **center speaker**
     so background people on the left or right are never tracked.
  3. Real **eye-to-eye tilt (`tiltDeg`)**, **head up/down reading angle (`pitchDeg`)**,
     and **eye openness (`eyeOpenPct`)** so viewers can clearly see when the speaker
     looks down at notes vs. looks up at the room.

Important note:
  This script does NOT claim to detect lies. Head angles and voice loudness are
  purely observable audio-visual measurements, paired with user-editable captions
  and topic tallies in `src/data/on_the_record_cues.json`.

Where to customize:
  - Adjust `CENTER_MIN_X` / `CENTER_MAX_X` if the main speaker stands slightly
    left or right of center in another clip.
  - Edit `MESH_INDICES` and `MESH_EDGES` to make the wireframe denser or simpler.
  - Adjust `DBFS_MIN` / `DBFS_MAX` to tune how responsive the VU meter needle feels.
"""

from __future__ import annotations

import argparse
import math
import tempfile
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import cv2
import librosa
import mediapipe as mp
import numpy as np
from mediapipe.tasks import python as mp_python
from mediapipe.tasks.python import vision as mp_vision

from analyze.common import (
    DATA_DIR,
    INPUT_DIR,
    MODELS_DIR,
    OUTPUT_DIR,
    PROJECT_ROOT,
    ensure_dirs,
    extract_audio_wav,
    prepare_playback_video,
    probe_video,
    write_json,
)

# ---------------------------------------------------------------------------
# Tunable extraction settings
# ---------------------------------------------------------------------------
FACE_MODEL_PATH = MODELS_DIR / "face_landmarker.task"

# Horizontal zone (0..1) where the main podium speaker must sit.
# Locks tracking onto the center speaker and ignores people standing behind left/right.
CENTER_MIN_X = 0.32
CENTER_MAX_X = 0.68

# Smoothing factors (0 = frozen, 1 = raw frame-to-frame)
ANGLE_EMA_ALPHA = 0.25
DBFS_EMA_ALPHA = 0.35

# Analog VU meter range
DBFS_FLOOR = -55.0
DBFS_CEIL = 0.0

# ---------------------------------------------------------------------------
# Compact MediaPipe landmark indices for an authentic, lightweight wireframe
# (Stored as a small lookup dict per frame so the JSON stays fast to bundle.)
# ---------------------------------------------------------------------------
MESH_INDICES: List[int] = [
    # Forehead & jaw oval
    10, 338, 297, 332, 284, 389, 454, 361, 397, 379, 152,
    150, 172, 132, 234, 162, 54, 103, 109,
    # Brows
    70, 105, 107, 336, 334, 300,
    # Nose bridge & tip
    168, 6, 197, 5, 4, 1, 98, 327,
    # Eyes (outer, top, inner, bottom) + iris centers (468, 473)
    33, 159, 133, 145, 468,
    362, 386, 263, 374, 473,
    # Outer lips
    61, 39, 0, 269, 291, 314, 17, 84,
    # Cheek anchors for clean triangular wireframe lines
    116, 123, 187, 205, 345, 352, 411, 425,
]

# Pre-mapped index pairs (using positions in `MESH_INDICES`, computed once at runtime)
_RAW_EDGES: List[Tuple[int, int]] = [
    # Face oval loop
    (10, 338), (338, 297), (297, 332), (332, 284), (284, 389), (389, 454),
    (454, 361), (361, 397), (397, 379), (379, 152), (152, 150), (150, 172),
    (172, 132), (132, 234), (234, 162), (162, 54), (54, 103), (103, 109), (109, 10),
    # Eyebrows
    (70, 105), (105, 107), (336, 334), (334, 300),
    (107, 168), (336, 168),
    # Nose ridge & base
    (168, 6), (6, 197), (197, 5), (5, 4), (4, 1),
    (1, 98), (1, 327), (98, 4), (327, 4),
    # Left eye contour
    (33, 159), (159, 133), (133, 145), (145, 33),
    # Right eye contour
    (362, 386), (386, 263), (263, 374), (374, 362),
    # Mouth diamond
    (61, 39), (39, 0), (0, 269), (269, 291),
    (291, 314), (314, 17), (17, 84), (84, 61),
    # Structural wireframe triangles (forehead -> brows -> eyes -> cheeks -> jaw)
    (10, 107), (10, 336), (109, 105), (338, 334), (103, 70), (297, 300),
    (70, 33), (105, 159), (107, 133), (336, 362), (334, 386), (300, 263),
    (162, 33), (234, 116), (33, 116), (116, 145), (145, 205), (133, 6),
    (133, 197), (197, 205), (205, 98), (98, 39), (116, 123), (123, 187),
    (132, 123), (187, 61), (187, 205), (172, 187), (150, 84), (152, 17),
    (187, 84), (205, 61), (123, 116), (168, 362), (197, 362),
    (389, 263), (454, 345), (263, 345), (345, 374), (374, 425), (425, 327),
    (327, 269), (345, 352), (352, 411), (361, 352), (411, 291), (411, 425),
    (397, 411), (379, 314), (411, 314), (425, 291), (352, 345),
    (197, 425), (197, 116), (197, 345),
    # Chin & jaw symmetry lines
    (98, 61), (327, 291), (1, 0), (17, 152), (84, 152), (314, 152),
    # Forehead ribs
    (54, 70), (284, 300), (103, 105), (332, 334), (10, 168),
]

_IDX_TO_POS = {idx: pos for pos, idx in enumerate(MESH_INDICES)}
MESH_EDGES: List[List[int]] = [
    [_IDX_TO_POS[a], _IDX_TO_POS[b]] for a, b in _RAW_EDGES if a in _IDX_TO_POS and b in _IDX_TO_POS
]

# Key individual landmarks for geometry calculations
LM_LEFT_EYE_OUTER, LM_LEFT_EYE_INNER = 33, 133
LM_LEFT_EYE_TOP, LM_LEFT_EYE_BOTTOM = 159, 145
LM_RIGHT_EYE_INNER, LM_RIGHT_EYE_OUTER = 362, 263
LM_RIGHT_EYE_TOP, LM_RIGHT_EYE_BOTTOM = 386, 374
LM_LEFT_IRIS, LM_RIGHT_IRIS = 468, 473
LM_NOSE_TIP = 1
LM_CHIN = 152
LM_FOREHEAD = 10


def _dist(a: Any, b: Any, w: int, h: int) -> float:
    return math.hypot((a.x - b.x) * w, (a.y - b.y) * h)


def _pick_center_face(face_landmarks_list: List[List[Any]]) -> Optional[List[Any]]:
    """
    Choose the speaker closest to the horizontal center of the frame
    within `[CENTER_MIN_X, CENTER_MAX_X]`. Prefers larger foreground faces
    so background figures (like Rubio on the left or Hegseth on the right)
    are never picked up.
    """
    best_face: Optional[List[Any]] = None
    best_score = -1.0

    for landmarks in face_landmarks_list:
        xs = [lm.x for lm in landmarks]
        ys = [lm.y for lm in landmarks]
        cx = (min(xs) + max(xs)) * 0.5
        if cx < CENTER_MIN_X or cx > CENTER_MAX_X:
            continue

        width = max(xs) - min(xs)
        height = max(ys) - min(ys)
        area = width * height
        center_bonus = 1.0 - abs(cx - 0.5) * 2.0
        score = area * (0.65 + 0.35 * max(0.0, center_bonus))
        if score > best_score:
            best_score = score
            best_face = landmarks

    return best_face


def _compute_audio_dbfs(video_path: Path, frame_count: int, fps: float) -> Tuple[List[float], List[Dict[str, float]]]:
    """
    Compute per-frame RMS loudness in dBFS from the real audio track, plus
    a summary list of 1-second RMS windows to help inspect speech pauses.
    """
    fallback = [DBFS_FLOOR] * frame_count
    with tempfile.TemporaryDirectory() as tmp_dir:
        wav_path = Path(tmp_dir) / "audio.wav"
        if not extract_audio_wav(video_path, wav_path, sample_rate=22050) or not wav_path.exists():
            return fallback, []

        y, sr = librosa.load(str(wav_path), sr=22050, mono=True)
        if y.size == 0:
            return fallback, []

        hop_length = max(128, int(round(sr / max(1.0, fps))))
        rms = librosa.feature.rms(y=y, frame_length=hop_length * 2, hop_length=hop_length)[0]
        dbfs_raw = 20.0 * np.log10(np.maximum(rms, 1e-6))
        dbfs_clipped = np.clip(dbfs_raw, DBFS_FLOOR, DBFS_CEIL)

        per_frame: List[float] = []
        smooth_val: Optional[float] = None
        for idx in range(frame_count):
            val = float(dbfs_clipped[min(idx, len(dbfs_clipped) - 1)])
            if smooth_val is None:
                smooth_val = val
            else:
                smooth_val = smooth_val + DBFS_EMA_ALPHA * (val - smooth_val)
            per_frame.append(round(smooth_val, 1))

        # 0.5-second envelope summary (helpful for checking phrase pauses)
        buckets: List[Dict[str, float]] = []
        step = max(1, int(round(fps * 0.5)))
        for start in range(0, len(per_frame), step):
            chunk = per_frame[start : start + step]
            buckets.append(
                {
                    "sec": round(start / max(1.0, fps), 2),
                    "dbfs": round(float(np.mean(chunk)), 1),
                }
            )
        return per_frame, buckets


def _compute_head_metrics(landmarks: List[Any], w: int, h: int) -> Dict[str, Any]:
    """
    Compute observable head orientation signals:
      - `tiltDeg`: roll angle across the two eyes (positive = head tilted right)
      - `pitchRatio`: nose-tip vertical offset relative to forehead->chin span
                      (positive values mean looking down toward podium notes;
                       negative/near-zero values mean looking up toward the room)
      - `eyeOpenPct`: average Eye Aspect Ratio (EAR) mapped to 0..100%
    """
    left_eye = landmarks[LM_LEFT_IRIS]
    right_eye = landmarks[LM_RIGHT_IRIS]

    dx = (right_eye.x - left_eye.x) * w
    dy = (right_eye.y - left_eye.y) * h
    tilt_deg = math.degrees(math.atan2(dy, max(1e-5, abs(dx))))

    # Eye midpoint -> nose tip vertical proportion vs forehead -> chin
    eye_mid_y = (left_eye.y + right_eye.y) * 0.5
    face_h = max(1e-5, landmarks[LM_CHIN].y - landmarks[LM_FOREHEAD].y)
    nose_drop = (landmarks[LM_NOSE_TIP].y - eye_mid_y) / face_h

    # Eye openness (EAR)
    l_v = _dist(landmarks[LM_LEFT_EYE_TOP], landmarks[LM_LEFT_EYE_BOTTOM], w, h)
    l_h = max(1e-5, _dist(landmarks[LM_LEFT_EYE_OUTER], landmarks[LM_LEFT_EYE_INNER], w, h))
    r_v = _dist(landmarks[LM_RIGHT_EYE_TOP], landmarks[LM_RIGHT_EYE_BOTTOM], w, h)
    r_h = max(1e-5, _dist(landmarks[LM_RIGHT_EYE_INNER], landmarks[LM_RIGHT_EYE_OUTER], w, h))
    ear = ((l_v / l_h) + (r_v / r_h)) * 0.5
    eye_open_pct = max(0.0, min(100.0, (ear - 0.06) / (0.30 - 0.06) * 100.0))

    # Compact [x, y] pairs for the selected wireframe landmarks
    pts = [[round(float(landmarks[i].x), 4), round(float(landmarks[i].y), 4)] for i in MESH_INDICES]

    # Bounding box around the speaker's face (normalized 0..1)
    xs = [lm.x for lm in landmarks]
    ys = [lm.y for lm in landmarks]
    pad_x = (max(xs) - min(xs)) * 0.22
    pad_y = (max(ys) - min(ys)) * 0.22
    box = [
        round(max(0.0, min(xs) - pad_x), 4),
        round(max(0.0, min(ys) - pad_y), 4),
        round(min(1.0, max(xs) + pad_x), 4),
        round(min(1.0, max(ys) + pad_y), 4),
    ]

    return {
        "tiltDeg": round(tilt_deg, 1),
        "noseDrop": round(nose_drop, 4),
        "eyeOpenPct": round(eye_open_pct, 1),
        "leftEye": [round(float(left_eye.x), 4), round(float(left_eye.y), 4)],
        "rightEye": [round(float(right_eye.x), 4), round(float(right_eye.y), 4)],
        "box": box,
        "pts": pts,
    }


def extract_on_the_record(video_path: Path, video_src: str) -> Dict[str, Any]:
    """Run full local extraction for the `on-the-record` editorial HUD."""
    ensure_dirs()
    if not FACE_MODEL_PATH.exists():
        raise FileNotFoundError(
            f"Missing MediaPipe face model at {FACE_MODEL_PATH}. "
            "Run `extract_face_audio.py` once or download face_landmarker.task."
        )

    meta = probe_video(video_path)
    fps = float(meta["fps"])
    width = int(meta["width"])
    height = int(meta["height"])
    frame_count = int(meta["frameCount"])

    print(f"Analyzing audio loudness (dBFS) across {frame_count} frames ...")
    dbfs_series, envelope = _compute_audio_dbfs(video_path, frame_count, fps)

    print("Tracking center speaker face mesh & head angle (ignoring side figures) ...")
    options = mp_vision.FaceLandmarkerOptions(
        base_options=mp_python.BaseOptions(model_asset_path=str(FACE_MODEL_PATH)),
        running_mode=mp_vision.RunningMode.VIDEO,
        num_faces=3,
        min_face_detection_confidence=0.4,
        min_face_presence_confidence=0.4,
        min_tracking_confidence=0.4,
    )

    frames: List[Dict[str, Any]] = []
    cap = cv2.VideoCapture(str(video_path))

    smooth_tilt: Optional[float] = None
    smooth_nose_drop: Optional[float] = None
    last_good: Optional[Dict[str, Any]] = None
    detected_count = 0

    with mp_vision.FaceLandmarker.create_from_options(options) as landmarker:
        frame_idx = 0
        while True:
            ok, bgr = cap.read()
            if not ok:
                break

            rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
            mp_img = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
            timestamp_ms = int(round((frame_idx / max(1.0, fps)) * 1000.0))
            result = landmarker.detect_for_video(mp_img, timestamp_ms)

            face = _pick_center_face(result.face_landmarks) if result.face_landmarks else None
            dbfs_val = dbfs_series[min(frame_idx, len(dbfs_series) - 1)]

            if face is not None:
                metrics = _compute_head_metrics(face, width, height)
                detected_count += 1
                last_good = metrics
            else:
                metrics = last_good

            if metrics is not None:
                raw_tilt = metrics["tiltDeg"]
                raw_drop = metrics["noseDrop"]
                if smooth_tilt is None:
                    smooth_tilt = raw_tilt
                    smooth_nose_drop = raw_drop
                else:
                    smooth_tilt = smooth_tilt + ANGLE_EMA_ALPHA * (raw_tilt - smooth_tilt)
                    smooth_nose_drop = smooth_nose_drop + ANGLE_EMA_ALPHA * (raw_drop - smooth_nose_drop)

                frames.append(
                    {
                        "f": frame_idx,
                        "t": round(frame_idx / max(1.0, fps), 3),
                        "dbfs": dbfs_val,
                        "found": face is not None,
                        "tilt": round(smooth_tilt, 1),
                        "drop": round(smooth_nose_drop, 4),
                        "eye": metrics["eyeOpenPct"],
                        "le": metrics["leftEye"],
                        "re": metrics["rightEye"],
                        "box": metrics["box"],
                        "pts": metrics["pts"],
                    }
                )
            else:
                frames.append(
                    {
                        "f": frame_idx,
                        "t": round(frame_idx / max(1.0, fps), 3),
                        "dbfs": dbfs_val,
                        "found": False,
                        "tilt": 0.0,
                        "drop": 0.0,
                        "eye": 0.0,
                        "le": [0.5, 0.3],
                        "re": [0.5, 0.3],
                        "box": [0.4, 0.15, 0.6, 0.45],
                        "pts": [],
                    }
                )

            frame_idx += 1

    cap.release()

    # Self-calibrate pitch degrees around the speaker's median nose-drop ratio
    # Positive = tilted down toward notes; negative = looking up toward the camera/room
    valid_drops = [fr["drop"] for fr in frames if fr["found"] and fr["drop"] > 0]
    median_drop = float(np.median(valid_drops)) if valid_drops else 0.18
    for fr in frames:
        # Scale difference in forehead-to-chin nose offset into intuitive approximate pitch degrees
        fr["pitch"] = round((fr["drop"] - median_drop) * 140.0, 1)

    # Trim metadata frameCount to actual decoded frames so Remotion matches exactly
    actual_count = len(frames)
    meta["frameCount"] = actual_count
    meta["durationSec"] = round(actual_count / max(1.0, fps), 3)
    meta["videoSrc"] = video_src

    # Build lightweight downsampled timeline series for the bottom 3-row chart (~220 points)
    max_chart_pts = 220
    sample_idx = np.linspace(0, max(0, actual_count - 1), min(max_chart_pts, max(1, actual_count))).astype(int)
    chart_dbfs = [frames[int(i)]["dbfs"] for i in sample_idx]
    chart_angle = [frames[int(i)]["tilt"] for i in sample_idx]
    chart_pitch = [frames[int(i)]["pitch"] for i in sample_idx]

    return {
        "preset": "on-the-record",
        "meta": meta,
        "meshEdges": MESH_EDGES,
        "summary": {
            "detectedFrames": detected_count,
            "totalFrames": actual_count,
            "detectionPct": round((detected_count / max(1, actual_count)) * 100.0, 1),
            "medianDrop": round(median_drop, 4),
            "peakDbfs": round(max(dbfs_series) if dbfs_series else DBFS_FLOOR, 1),
            "avgDbfs": round(float(np.mean(dbfs_series)) if dbfs_series else DBFS_FLOOR, 1),
        },
        "chart": {
            "dbfs": chart_dbfs,
            "tilt": chart_angle,
            "pitch": chart_pitch,
        },
        "envelope": envelope,
        "frames": frames,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Extract on-the-record audio + center-face mesh telemetry.")
    parser.add_argument("video", help="Path to source video (e.g. input/sports/FOEpX2pDGUBk4vMy.mp4)")
    parser.add_argument(
        "--out",
        default=str(DATA_DIR / "on_the_record.json"),
        help="Output JSON path (default: src/data/on_the_record.json)",
    )
    args = parser.parse_args()

    # Make sure mirrored preset folders exist
    (INPUT_DIR / "on-the-record").mkdir(parents=True, exist_ok=True)
    (OUTPUT_DIR / "on-the-record").mkdir(parents=True, exist_ok=True)

    video_path = Path(args.video)
    if not video_path.is_absolute():
        video_path = (PROJECT_ROOT / video_path).resolve()

    print(f"Preparing H.264 playback copy for {video_path.name} ...")
    video_src = prepare_playback_video(video_path)

    payload = extract_on_the_record(video_path, video_src)
    out_path = Path(args.out)
    write_json(out_path, payload)

    print(
        f"Saved {out_path} ({payload['meta']['frameCount']} frames, "
        f"{payload['meta']['durationSec']}s, center face locked on "
        f"{payload['summary']['detectionPct']}% of frames)"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

