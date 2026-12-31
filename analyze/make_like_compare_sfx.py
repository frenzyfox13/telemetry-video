"""
analyze/make_like_compare_sfx.py
================================
Tiny, crisp 10.0s 48kHz stereo SFX track synced to the 4 distinct `2027`
bursts in `src/templates/NewYearLikeCompareHUD.tsx`:
  - 0.85s: Heart tap pop + sparkle chime (Burst 1: Crystal Heart)
  - 3.35s: Bright rising harmonic chime (Burst 2: Aurora Starburst)
  - 5.85s: Playful soft bubble fizz + pop (Burst 3: Floating Fizz & Mini-Hearts)
  - 8.15s: Soft distant firework bloom + warm chord fade (Burst 4: Crystal 27 Finale)
"""

from __future__ import annotations

import wave
from pathlib import Path
import numpy as np

OUT_WAV = Path(__file__).resolve().parent.parent / "public" / "audio" / "like_compare_10s_sfx.wav"
SR = 48000
DUR = 10.0
N = int(SR * DUR)
rng = np.random.default_rng(202710)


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


def pop(f0: float = 460.0) -> np.ndarray:
    t = np.linspace(0, 0.14, int(SR * 0.14), endpoint=False)
    f = f0 + 920.0 * np.exp(-t * 36.0)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 32.0) * 0.65


def chime(notes: list[float]) -> np.ndarray:
    out = np.zeros(int(SR * 1.1))
    for idx, f in enumerate(notes):
        i0 = int(idx * 0.06 * SR)
        seg = np.linspace(0, 1.1 - idx * 0.06, len(out) - i0, endpoint=False)
        env = np.exp(-seg * 4.5) * (1.0 - np.exp(-seg * 200.0))
        out[i0:] += (np.sin(2 * np.pi * f * seg) + 0.3 * np.sin(2 * np.pi * f * 2 * seg)) * env * 0.22
    return out


def fizz_bubbles() -> np.ndarray:
    out = np.zeros(int(SR * 1.4))
    for _ in range(18):
        off = float(rng.uniform(0.0, 1.05))
        f = float(rng.uniform(620.0, 1680.0))
        i0 = int(off * SR)
        seg = np.linspace(0, 0.12, min(int(SR * 0.12), len(out) - i0), endpoint=False)
        env = np.exp(-seg * 34.0) * (1.0 - np.exp(-seg * 300.0))
        out[i0 : i0 + len(seg)] += np.sin(2 * np.pi * (f + 420 * seg) * seg) * env * 0.20
    return out


def finale_boom() -> np.ndarray:
    dur = 1.8
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    f = 48.0 + 82.0 * np.exp(-t * 14.0)
    boom = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 4.0) * 0.55
    crackle = np.zeros_like(t)
    for _ in range(32):
        pt = float(rng.uniform(0.08, 1.35))
        pi = int(pt * SR)
        pd = int(SR * 0.012)
        if pi + pd < len(crackle):
            seg = np.linspace(0, 0.012, pd, endpoint=False)
            crackle[pi : pi + pd] += rng.standard_normal(pd) * np.exp(-seg * 300.0) * 0.26 * (1.0 - pt / 1.5)
    return boom + crackle


def main() -> int:
    OUT_WAV.parent.mkdir(parents=True, exist_ok=True)
    ml = np.zeros(N, dtype=np.float64)
    mr = np.zeros(N, dtype=np.float64)

    # Burst 1: Crystal heart
    _add(ml, mr, 0.85, pop(440.0), pan=0.25, gain=0.85)
    _add(ml, mr, 0.87, chime([1046.5, 1318.5, 1568.0, 2093.0]), pan=0.25, gain=0.72)

    # Burst 2: Aurora starburst
    _add(ml, mr, 3.35, pop(560.0), pan=0.35, gain=0.80)
    _add(ml, mr, 3.38, chime([1174.7, 1480.0, 1760.0, 2349.3]), pan=0.35, gain=0.72)

    # Burst 3: Champagne fizz & floating hearts
    _add(ml, mr, 5.85, pop(360.0), pan=0.30, gain=0.90)
    _add(ml, mr, 5.88, fizz_bubbles(), pan=0.30, gain=0.82)

    # Burst 4: Grand crystal 27 fireworks + warm chord
    _add(ml, mr, 8.10, finale_boom(), pan=0.32, gain=0.80)
    _add(ml, mr, 8.18, chime([523.25, 659.25, 783.99, 987.77, 1174.66]), pan=0.0, gain=0.78)

    # Smooth tail fade-out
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

    print(f"Saved 10s compare SFX: {OUT_WAV} (peak={peak:.2f})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

