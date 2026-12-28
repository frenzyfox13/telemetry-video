"""
analyze/extract_face_audio.py
=============================
Local CPU telemetry extractor for the `face-audio` preset.

Uses:
  - MediaPipe Tasks API (`FaceLandmarker` + `HandLandmarker`) — compatible with
    MediaPipe 1.5+, which replaced the legacy `mp.solutions` API.
  - OpenCV (`cv2`) to read video frames.
  - Librosa to compute vocal pitch (Hz via `pyin`) and a compact mel spectrogram
    for the scrolling spectrogram panel in `FaceAudioHUD.tsx`.

What it writes to `src/data/telemetry.json`:
  - `meta`: video width, height, fps, duration, frameCount, public `videoSrc`
  - `frames`: per-frame eyeOpenPct, mouthOpenPct, handToMouthPct, pitchHz,
    mouthCenter, mouthRadius, and handPoint
  - `spectrogram`: downsampled column-major mel energy values (0..1)
  - `summary`: average/peak overview numbers for quick checks

Where to customize:
  - Change `MAX_SPECTROGRAM_COLS` or `SPECTROGRAM_BINS` to adjust spectrogram resolution.
  - Tune openness scaling inside `_compute_eye_open_pct()` / `_compute_mouth_open_pct()`.
  - Model files are cached once inside `analyze/models/` so future runs stay fully offline.
"""

from __future__ import annotations

import math
import tempfile
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import cv2
import librosa
import mediapipe as mp
import numpy as np
from mediapipe.tasks import python as mp_python
from mediapipe.tasks.python import vision as mp_vision

from analyze.common import (
    MODELS_DIR,
    ensure_dirs,
    extract_audio_wav,
    probe_video,
)

# Official MediaPipe Task model URLs (downloaded once into `analyze/models/`)
FACE_MODEL_URL = (
    "https://storage.googleapis.com/mediapipe-models/face_landmarker/"
    "face_landmarker/float16/1/face_landmarker.task"
)
HAND_MODEL_URL = (
    "https://storage.googleapis.com/mediapipe-models/hand_landmarker/"
    "hand_landmarker/float16/1/hand_landmarker.task"
)

# Key FaceLandmarker landmark indices (MediaPipe 478-point face mesh)
LEFT_EYE_TOP, LEFT_EYE_BOTTOM = 159, 145
LEFT_EYE_INNER, LEFT_EYE_OUTER = 133, 33
RIGHT_EYE_TOP, RIGHT_EYE_BOTTOM = 386, 374
RIGHT_EYE_INNER, RIGHT_EYE_OUTER = 362, 263

UPPER_LIP_INNER, LOWER_LIP_INNER = 13, 14
MOUTH_LEFT, MOUTH_RIGHT = 61, 291

# Spectrogram resolution kept compact so `telemetry.json` stays light and fast to bundle
SPECTROGRAM_BINS = 24
MAX_SPECTROGRAM_COLS = 180


def _ensure_model_file(filename: str, url: str) -> Path:
    """Download a MediaPipe `.task` model file once into `analyze/models/`."""
    ensure_dirs()
    target = MODELS_DIR / filename
    if target.exists() and target.stat().st_size > 0:
        return target

    print(f"Downloading MediaPipe model: {filename} ...")
    urllib.request.urlretrieve(url, target)
    return target


def _dist(a: Any, b: Any, width: int, height: int) -> float:
    """Pixel-space Euclidean distance between two normalized landmarks."""
    dx = (a.x - b.x) * width
    dy = (a.y - b.y) * height
    return math.hypot(dx, dy)


def _clamp_pct(value: float) -> float:
    return round(max(0.0, min(100.0, value)), 1)


def _compute_eye_open_pct(landmarks: List[Any], width: int, height: int) -> float:
    """
    Compute average Eye Aspect Ratio (EAR) across both eyes and map it to 0..100%.
    Typical EAR sits around ~0.06 when closed and ~0.34 when comfortably open.
    """
    left_v = _dist(landmarks[LEFT_EYE_TOP], landmarks[LEFT_EYE_BOTTOM], width, height)
    left_h = max(1e-5, _dist(landmarks[LEFT_EYE_INNER], landmarks[LEFT_EYE_OUTER], width, height))

    right_v = _dist(landmarks[RIGHT_EYE_TOP], landmarks[RIGHT_EYE_BOTTOM], width, height)
    right_h = max(1e-5, _dist(landmarks[RIGHT_EYE_INNER], landmarks[RIGHT_EYE_OUTER], width, height))

    ear = ((left_v / left_h) + (right_v / right_h)) * 0.5
    return _clamp_pct((ear - 0.06) / (0.34 - 0.06) * 100.0)


def _compute_mouth_open_pct(landmarks: List[Any], width: int, height: int) -> float:
    """
    Compute inner lip gap divided by mouth width and map it to 0..100%.
    """
    gap = _dist(landmarks[UPPER_LIP_INNER], landmarks[LOWER_LIP_INNER], width, height)
    mouth_w = max(1e-5, _dist(landmarks[MOUTH_LEFT], landmarks[MOUTH_RIGHT], width, height))
    ratio = gap / mouth_w
    return _clamp_pct((ratio - 0.02) / (0.55 - 0.02) * 100.0)


def _analyze_audio(video_path: Path, frame_count: int, fps: float) -> Tuple[List[Optional[float]], Dict[str, Any]]:
    """
    Extract mono audio and compute:
      1. Per-frame vocal pitch estimates in Hz (aligned to `frame_count`).
      2. A compact mel spectrogram dictionary for the HUD's scrolling display.
    If the clip has no audio stream, returns empty/null placeholders cleanly.
    """
    empty_pitch: List[Optional[float]] = [None] * frame_count
    empty_spec = {
        "columns": min(MAX_SPECTROGRAM_COLS, max(1, frame_count)),
        "bins": SPECTROGRAM_BINS,
        "values": [[0.0] * SPECTROGRAM_BINS for _ in range(min(MAX_SPECTROGRAM_COLS, max(1, frame_count)))],
    }

    with tempfile.TemporaryDirectory() as tmp_dir:
        wav_path = Path(tmp_dir) / "audio.wav"
        has_audio = extract_audio_wav(video_path, wav_path, sample_rate=22050)
        if not has_audio or not wav_path.exists():
            return empty_pitch, empty_spec

        y, sr = librosa.load(str(wav_path), sr=22050, mono=True)
        if y.size == 0:
            return empty_pitch, empty_spec

        # --- Pitch tracking (Hz) aligned to video frame rate ---
        hop_length = max(128, int(round(sr / max(1.0, fps))))
        f0, _, _ = librosa.pyin(
            y,
            fmin=librosa.note_to_hz("C2"),
            fmax=librosa.note_to_hz("C6"),
            sr=sr,
            hop_length=hop_length,
        )

        pitch_per_frame: List[Optional[float]] = []
        for idx in range(frame_count):
            if idx < len(f0) and not np.isnan(f0[idx]):
                pitch_per_frame.append(round(float(f0[idx]), 1))
            else:
                pitch_per_frame.append(None)

        # --- Compact mel spectrogram (0..1 normalized) ---
        mel = librosa.feature.melspectrogram(y=y, sr=sr, n_mels=SPECTROGRAM_BINS, hop_length=hop_length)
        mel_db = librosa.power_to_db(mel, ref=np.max)
        # Shift from [-80, 0] dB into [0, 1]
        mel_norm = np.clip((mel_db + 80.0) / 80.0, 0.0, 1.0)

        target_cols = min(MAX_SPECTROGRAM_COLS, max(1, mel_norm.shape[1]))
        col_indices = np.linspace(0, mel_norm.shape[1] - 1, target_cols).astype(int)
        columns_data: List[List[float]] = []
        for c in col_indices:
            columns_data.append([round(float(v), 3) for v in mel_norm[:, c]])

        spectrogram = {
            "columns": target_cols,
            "bins": SPECTROGRAM_BINS,
            "values": columns_data,
        }
        return pitch_per_frame, spectrogram


def extract_face_audio(video_path: Path, video_src: str) -> Dict[str, Any]:
    """
    Main entry point called by `run.py`.
    Returns a JSON-serializable telemetry dictionary matching `TelemetryData` in TypeScript.
    """
    meta = probe_video(video_path)
    meta["videoSrc"] = video_src

    face_model_path = _ensure_model_file("face_landmarker.task", FACE_MODEL_URL)
    hand_model_path = _ensure_model_file("hand_landmarker.task", HAND_MODEL_URL)

    face_options = mp_vision.FaceLandmarkerOptions(
        base_options=mp_python.BaseOptions(model_asset_path=str(face_model_path)),
        running_mode=mp_vision.RunningMode.VIDEO,
        num_faces=1,
    )
    hand_options = mp_vision.HandLandmarkerOptions(
        base_options=mp_python.BaseOptions(model_asset_path=str(hand_model_path)),
        running_mode=mp_vision.RunningMode.VIDEO,
        num_hands=1,
    )

    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise RuntimeError(f"OpenCV could not open video: {video_path}")

    fps = float(meta["fps"])
    width = int(meta["width"])
    height = int(meta["height"])
    frames: List[Dict[str, Any]] = []

    with (
        mp_vision.FaceLandmarker.create_from_options(face_options) as face_detector,
        mp_vision.HandLandmarker.create_from_options(hand_options) as hand_detector,
    ):
        frame_idx = 0
        while True:
            ok, bgr_frame = cap.read()
            if not ok:
                break

            rgb_frame = cv2.cvtColor(bgr_frame, cv2.COLOR_BGR2RGB)
            mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_frame)
            timestamp_ms = int(round((frame_idx / fps) * 1000.0))

            face_result = face_detector.detect_for_video(mp_image, timestamp_ms)
            hand_result = hand_detector.detect_for_video(mp_image, timestamp_ms)

            face_detected = bool(face_result.face_landmarks)
            eye_open_pct = 0.0
            mouth_open_pct = 0.0
            mouth_center: Optional[Dict[str, float]] = None
            mouth_radius = 0.06
            hand_point: Optional[Dict[str, float]] = None
            hand_to_mouth_pct: Optional[float] = None

            if face_detected:
                lms = face_result.face_landmarks[0]
                eye_open_pct = _compute_eye_open_pct(lms, width, height)
                mouth_open_pct = _compute_mouth_open_pct(lms, width, height)

                mx = (lms[UPPER_LIP_INNER].x + lms[LOWER_LIP_INNER].x + lms[MOUTH_LEFT].x + lms[MOUTH_RIGHT].x) / 4.0
                my = (lms[UPPER_LIP_INNER].y + lms[LOWER_LIP_INNER].y + lms[MOUTH_LEFT].y + lms[MOUTH_RIGHT].y) / 4.0
                mouth_center = {"x": round(float(mx), 4), "y": round(float(my), 4)}

                mouth_width_norm = abs(lms[MOUTH_RIGHT].x - lms[MOUTH_LEFT].x)
                mouth_radius = round(float(max(0.035, min(0.14, mouth_width_norm * 0.78))), 4)

            if hand_result.hand_landmarks:
                # Index fingertip (landmark 8) works nicely for expressive face/mouth gestures
                tip = hand_result.hand_landmarks[0][8]
                hand_point = {"x": round(float(tip.x), 4), "y": round(float(tip.y), 4)}

                if mouth_center is not None:
                    # Express distance relative to frame diagonal, mapped gently to 0..100
                    dx = (tip.x - mouth_center["x"]) * width
                    dy = (tip.y - mouth_center["y"]) * height
                    diag = max(1.0, math.hypot(width, height))
                    hand_to_mouth_pct = _clamp_pct((math.hypot(dx, dy) / (diag * 0.45)) * 100.0)

            frames.append(
                {
                    "frame": frame_idx,
                    "timeSec": round(frame_idx / fps, 3),
                    "faceDetected": face_detected,
                    "eyeOpenPct": eye_open_pct,
                    "mouthOpenPct": mouth_open_pct,
                    "handToMouthPct": hand_to_mouth_pct,
                    "pitchHz": None,  # populated below after audio pass
                    "mouthCenter": mouth_center,
                    "mouthRadius": mouth_radius,
                    "handPoint": hand_point,
                }
            )
            frame_idx += 1

    cap.release()

    # Keep meta frame count aligned with actual decoded frames
    actual_count = max(1, len(frames))
    meta["frameCount"] = actual_count
    meta["durationSec"] = round(actual_count / fps, 3)

    pitch_per_frame, spectrogram = _analyze_audio(video_path, actual_count, fps)
    for idx, entry in enumerate(frames):
        entry["pitchHz"] = pitch_per_frame[idx] if idx < len(pitch_per_frame) else None

    eye_values = [f["eyeOpenPct"] for f in frames if f["faceDetected"]]
    mouth_values = [f["mouthOpenPct"] for f in frames if f["faceDetected"]]
    pitch_values = [f["pitchHz"] for f in frames if f["pitchHz"] is not None]
    hand_values = [f["handToMouthPct"] for f in frames if f["handToMouthPct"] is not None]

    return {
        "preset": "face-audio",
        "meta": meta,
        "frames": frames,
        "spectrogram": spectrogram,
        "summary": {
            "avgEyeOpenPct": round(sum(eye_values) / len(eye_values), 1) if eye_values else 0.0,
            "peakMouthOpenPct": round(max(mouth_values), 1) if mouth_values else 0.0,
            "avgPitchHz": round(sum(pitch_values) / len(pitch_values), 1) if pitch_values else None,
            "minHandToMouthPct": round(min(hand_values), 1) if hand_values else None,
        },
    }

