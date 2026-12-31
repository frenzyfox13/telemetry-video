"""
analyze/make_heist_sfx.py
=========================
Synthesizes a hilarious, crisp 25.0-second 48kHz stereo foley sound track
synced frame-for-frame to `src/templates/ClaudeHeistHUD.tsx` ("How Claude Stole Google"):

  - 0.0–25.0s: Soft authentic server-room cooling fan hum
  - 1.40s:     Steel door creak opening
  - 1.8–6.6s:  Rapid funny little tippy-tap footsteps (left -> right)
  - 3.8–6.0s:  Yellow cart rolling wheel squeaks
  - 7.20s:     Crisp cable plug-in CLUNK
  - 7.8–14.8s: Rising data-copying telemetry blips (SPEEDING UP!)
  - 15.00s:    Bright 100% COPY COMPLETE ding!
  - 16.00s:    Startled lookout '!' alert chirp
  - 16.5–17.6s: Playful little pop/boing as the blue star leaps out of the screen
  - 18.2–22.8s: Fast panic scurry footsteps back to the door
  - 23.20s:    Heavy metal door SLAM + quiet cool room echo

Output:
  `public/audio/claude_heist_25s_sfx.wav`
"""

from __future__ import annotations

import wave
from pathlib import Path
from typing import Tuple

import numpy as np

OUT_WAV = Path(__file__).resolve().parent.parent / "public" / "audio" / "claude_heist_25s_sfx.wav"
SR = 48000
DUR = 25.0
N = int(SR * DUR)
rng = np.random.default_rng(202607)


def _add(ml: np.ndarray, mr: np.ndarray, sec: float, sig: np.ndarray, pan: float = 0.0, gain: float = 1.0) -> None:
    i0 = max(0, int(sec * SR))
    if i0 >= N:
        return
    i1 = min(N, i0 + len(sig))
    p = float(np.clip(pan, -1.0, 1.0))
    ang = (p + 1.0) * (np.pi / 4.0)
    chunk = sig[: i1 - i0] * gain
    ml[i0:i1] += chunk * np.cos(ang)
    mr[i0:i1] += chunk * np.sin(ang)


def _lowpass(x: np.ndarray, alpha: float) -> np.ndarray:
    try:
        from scipy.signal import lfilter

        return lfilter([alpha], [1.0, -(1.0 - alpha)], x)
    except Exception:
        out = np.empty_like(x)
        prev = 0.0
        for i, v in enumerate(x):
            prev = prev + alpha * (v - prev)
            out[i] = prev
        return out


def make_room_hum() -> np.ndarray:
    t = np.linspace(0, DUR, N, endpoint=False)
    air = _lowpass(rng.standard_normal(N), 0.045) * 0.22
    hum = np.sin(2 * np.pi * 60.0 * t) * 0.032 + np.sin(2 * np.pi * 120.0 * t) * 0.018
    return air + hum


def make_door_creak() -> np.ndarray:
    dur = 0.95
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    f = 310.0 + 180.0 * np.sin(t * 7.5) + 95.0 * (t / dur)
    creak = (np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.4 * np.sin(4 * np.pi * np.cumsum(f) / SR))
    # Slight grainy squeak modulation
    grain = 0.55 + 0.45 * np.sin(2 * np.pi * 24.0 * t)
    env = np.sin(np.pi * t / dur) ** 0.7
    return creak * grain * env * 0.14


def make_tippy_tap(pitch_mult: float = 1.0) -> np.ndarray:
    dur = 0.055
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    f = 320.0 * pitch_mult + 420.0 * np.exp(-t * 90.0)
    click = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 68.0)
    pat = _lowpass(rng.standard_normal(len(t)), 0.35) * np.exp(-t * 95.0) * 0.4
    return (click + pat) * 0.38


def make_cart_squeak() -> np.ndarray:
    dur = 0.28
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    f = 1850.0 + 260.0 * np.sin(t * 18.0)
    env = np.sin(np.pi * t / dur) ** 1.2
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env * 0.075


def make_clunk() -> np.ndarray:
    dur = 0.18
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    thud = np.sin(2 * np.pi * np.cumsum(115.0 + 180.0 * np.exp(-t * 38.0)) / SR) * np.exp(-t * 28.0)
    snap = _lowpass(rng.standard_normal(n), 0.55) * np.exp(-t * 70.0) * 0.65
    return (thud * 0.9 + snap) * 0.75


def make_copy_blip(freq: float) -> np.ndarray:
    dur = 0.085
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = np.exp(-t * 36.0) * (1.0 - np.exp(-t * 450.0))
    return np.sin(2 * np.pi * freq * t) * env * 0.24


def make_ding() -> np.ndarray:
    dur = 1.25
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    sig = (
        np.sin(2 * np.pi * 1318.5 * t) * np.exp(-t * 3.8) * 0.55
        + np.sin(2 * np.pi * 2637.0 * t) * np.exp(-t * 6.0) * 0.25
        + np.sin(2 * np.pi * 1975.5 * t) * np.exp(-t * 4.5) * 0.22
    )
    return sig


def make_alert_chirp() -> np.ndarray:
    dur = 0.26
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    f = 920.0 + 980.0 * np.clip(t / 0.10, 0, 1)
    env = np.exp(-t * 14.0) * (1.0 - np.exp(-t * 500.0))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env * 0.42


def make_boing() -> np.ndarray:
    dur = 0.42
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    f = 240.0 + 480.0 * (t / dur) + 90.0 * np.sin(2 * np.pi * 22.0 * t)
    env = np.exp(-t * 6.5) * (1.0 - np.exp(-t * 300.0))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env * 0.42


def make_door_slam() -> np.ndarray:
    dur = 0.85
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    boom = np.sin(2 * np.pi * np.cumsum(52.0 + 130.0 * np.exp(-t * 24.0)) / SR) * np.exp(-t * 6.5)
    bang = _lowpass(rng.standard_normal(n), 0.35) * np.exp(-t * 12.0) * 0.9
    tail = _lowpass(rng.standard_normal(n), 0.12) * np.exp(-t * 3.8) * 0.25
    return (boom * 0.95 + bang + tail) * 0.92


def main() -> int:
    OUT_WAV.parent.mkdir(parents=True, exist_ok=True)
    hum = make_room_hum()
    ml = hum.copy()
    mr = hum.copy()

    # 1. Door creak opening
    _add(ml, mr, 1.40, make_door_creak(), pan=-0.55, gain=0.9)

    # 2. Sneaky tippy-tap footsteps entering (left -> right)
    ts = 1.95
    i = 0
    while ts < 6.8:
        pan = -0.55 + ((ts - 1.95) / 4.85) * 0.95
        _add(ml, mr, ts, make_tippy_tap(0.88 + (i % 4) * 0.08), pan=pan, gain=0.72)
        ts += 0.13 + (i % 2) * 0.03
        i += 1

    # 3. Rolling cart squeaks
    for sq_t in [4.1, 4.9, 5.7]:
        _add(ml, mr, sq_t, make_cart_squeak(), pan=-0.15, gain=0.75)

    # 4. Cable plug-in CLUNK at the server rack
    _add(ml, mr, 7.20, make_clunk(), pan=0.52, gain=0.95)

    # 5. Rising data-copy telemetry blips (speeding up cleanly 7.8s -> 14.8s)
    bt = 7.8
    step = 0.55
    while bt < 14.8:
        progress = (bt - 7.8) / 7.0
        freq = 540.0 + progress * 720.0
        _add(ml, mr, bt, make_copy_blip(freq), pan=0.55, gain=0.65)
        step = max(0.16, 0.55 - progress * 0.36)
        bt += step

    # 6. 100% COPY COMPLETE bright ding!
    _add(ml, mr, 15.00, make_ding(), pan=0.45, gain=0.88)

    # 7. Lookout startled '!' alert chirp
    _add(ml, mr, 16.00, make_alert_chirp(), pan=-0.52, gain=0.90)

    # 8. Blue Gemini star leaps out of screen!
    _add(ml, mr, 16.55, make_boing(), pan=0.50, gain=0.82)

    # 9. Panic scurry footsteps back out the door (right -> left, extra fast!)
    ts = 18.2
    i = 0
    while ts < 22.8:
        pan = 0.50 - ((ts - 18.2) / 4.6) * 1.05
        _add(ml, mr, ts, make_tippy_tap(1.08 + (i % 5) * 0.08), pan=pan, gain=0.85)
        ts += 0.085 + (i % 2) * 0.02
        i += 1

    # 10. Heavy steel door SLAM
    _add(ml, mr, 23.20, make_door_slam(), pan=-0.58, gain=0.98)

    # Clean fade-out tail
    t_all = np.linspace(0, DUR, N, endpoint=False)
    fade = np.clip((DUR - t_all) / 0.8, 0.0, 1.0)
    ml *= fade
    mr *= fade

    stereo = np.stack([ml, mr], axis=1)
    peak = float(np.max(np.abs(stereo))) or 1.0
    if peak > 0.86:
        stereo *= 0.86 / peak
    pcm = np.clip(stereo * 32767.0, -32768, 32767).astype(np.int16)
    with wave.open(str(OUT_WAV), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())

    print(f"Saved 25s heist foley SFX: {OUT_WAV} (peak={peak:.2f})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

