"""
analyze/make_newyear_sfx.py
===========================
Synthesizes clean, copyright-free 48kHz stereo sound effects for the
`NewYearSkylineHUD` (`8.0s`) New Year video:
  - 1.00s: Crisp tactile heart-tap pop + bright sparkle chime
  - 1.12s: Smooth rising firework launch whoosh
  - 1.75s, 2.35s, 3.05s, 4.35s, 5.40s: Stereo-panned firework booms + crackles
    (matched to each burst's exact left/right X position in the sky!)
  - 2.10s–7.80s: Warm, gentle shimmering major-9th bell pad chord fading cleanly out

Output:
  `public/audio/new_year_skyline_sfx.wav`

Where to customize:
  - Adjust `BURSTS` timestamps and stereo `pan` (-1 left .. +1 right) if you
    re-time any fireworks inside `src/templates/NewYearSkylineHUD.tsx`.
"""

from __future__ import annotations

import wave
from pathlib import Path
from typing import Tuple

import numpy as np

PROJECT_ROOT = Path(__file__).resolve().parent.parent
OUT_WAV = PROJECT_ROOT / "public" / "audio" / "new_year_skyline_sfx.wav"

SR = 48000
DURATION = 8.0
N = int(SR * DURATION)

# Deterministic seed so re-runs always produce the exact same clean audio
rng = np.random.default_rng(2027)


def _pan_stereo(mono: np.ndarray, pan: float) -> Tuple[np.ndarray, np.ndarray]:
    """Constant-power stereo panning (-1.0 = full left, 0.0 = center, +1.0 = full right)."""
    p = float(np.clip(pan, -1.0, 1.0))
    angle = (p + 1.0) * (np.pi / 4.0)
    return mono * np.cos(angle), mono * np.sin(angle)


def _add(mix_l: np.ndarray, mix_r: np.ndarray, start_sec: float, mono: np.ndarray, pan: float = 0.0, gain: float = 1.0) -> None:
    i0 = max(0, int(start_sec * SR))
    if i0 >= N:
        return
    i1 = min(N, i0 + len(mono))
    chunk = mono[: i1 - i0] * gain
    l_ch, r_ch = _pan_stereo(chunk, pan)
    mix_l[i0:i1] += l_ch
    mix_r[i0:i1] += r_ch


def _one_pole_lowpass(x: np.ndarray, alpha: float) -> np.ndarray:
    """Fast pure-NumPy soft low-pass smoothing (scipy optional)."""
    try:
        from scipy.signal import lfilter

        return lfilter([alpha], [1.0, -(1.0 - alpha)], x)
    except Exception:
        out = np.empty_like(x)
        prev = 0.0
        for idx, val in enumerate(x):
            prev = prev + alpha * (val - prev)
            out[idx] = prev
        return out


def make_tap_pop() -> np.ndarray:
    """Soft tactile glass-bubble heart click."""
    dur = 0.14
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    freq = 420.0 + 980.0 * np.exp(-t * 36.0)
    env = np.exp(-t * 34.0) * (1.0 - np.exp(-t * 400.0))
    return np.sin(2 * np.pi * np.cumsum(freq) / SR) * env * 0.55


def make_sparkle_chime() -> np.ndarray:
    """Bright tiny crystalline arpeggio sparkle on heart tap."""
    dur = 0.85
    out = np.zeros(int(SR * dur))
    notes = [(0.00, 1046.5), (0.045, 1318.5), (0.09, 1568.0), (0.14, 2093.0)]
    for offset, f in notes:
        i0 = int(offset * SR)
        seg = np.linspace(0, dur - offset, len(out) - i0, endpoint=False)
        env = np.exp(-seg * 5.2) * (1.0 - np.exp(-seg * 180.0))
        out[i0:] += (np.sin(2 * np.pi * f * seg) + 0.35 * np.sin(2 * np.pi * f * 2.0 * seg)) * env * 0.22
    return out


def make_whoosh() -> np.ndarray:
    """Rising firework launch whistle / air rush."""
    dur = 0.62
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    noise = rng.standard_normal(n)
    # Soft smoothed air noise
    filtered = _one_pole_lowpass(noise, 0.14)
    # Rising whistle tone
    f_whistle = 520.0 + 1350.0 * (t / dur) ** 1.4
    whistle = np.sin(2 * np.pi * np.cumsum(f_whistle) / SR) * 0.08
    env = np.sin(np.pi * (t / dur)) ** 0.85
    return (filtered * 0.45 + whistle) * env


def make_firework(intensity: float = 1.0) -> np.ndarray:
    """Warm distant low boom + crisp shimmering crackle tail."""
    dur = 1.75
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)

    # Low chesty boom
    boom_freq = 48.0 + 95.0 * np.exp(-t * 14.0)
    boom_env = np.exp(-t * 4.2) * (1.0 - np.exp(-t * 160.0))
    boom = np.sin(2 * np.pi * np.cumsum(boom_freq) / SR) * boom_env * 0.65

    # Initial air burst puff
    burst_noise = _one_pole_lowpass(rng.standard_normal(n), 0.28)
    burst_env = np.exp(-t * 9.5) * (1.0 - np.exp(-t * 220.0))
    burst = burst_noise * burst_env * 0.65

    # Delicate sparkling crackles scattered between 0.08s and 1.35s
    crackle = np.zeros(n)
    num_pops = int(38 * intensity)
    for _ in range(num_pops):
        pt = float(rng.uniform(0.08, 1.35))
        pi = int(pt * SR)
        pd = int(SR * rng.uniform(0.006, 0.018))
        if pi + pd >= n:
            continue
        seg = np.linspace(0, pd / SR, pd, endpoint=False)
        env = np.exp(-seg * rng.uniform(220, 420))
        pop = rng.standard_normal(pd) * env * float(rng.uniform(0.18, 0.52)) * (1.0 - pt / 1.55)
        crackle[pi : pi + pd] += pop

    return (boom + burst + crackle) * intensity


def make_warm_chord() -> Tuple[np.ndarray, np.ndarray]:
    """Dreamy, calm major-9th bell pad chord blooming as '2027' shines."""
    dur = 5.9
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    # Cmaj9 (warm, hopeful, timeless): C4, G4, B4, D5, E5
    freqs = [261.63, 392.00, 493.88, 587.33, 659.25]
    pans = [-0.45, -0.15, 0.15, 0.42, 0.0]

    l_out = np.zeros(n)
    r_out = np.zeros(n)

    # Smooth bloom in (0.9s), gentle hold, warm fade out over final 2.1s
    attack = np.clip(t / 0.9, 0.0, 1.0) ** 1.6
    release = np.clip((dur - t) / 2.2, 0.0, 1.0) ** 1.4
    env = attack * release

    for idx, (f, pan) in enumerate(zip(freqs, pans)):
        # Tiny natural chorus detune
        sig = (
            np.sin(2 * np.pi * f * t) * 0.55
            + np.sin(2 * np.pi * (f * 1.0025) * t) * 0.30
            + np.sin(2 * np.pi * (f * 2.0) * t) * 0.12 * np.exp(-t * 0.5)
        )
        # Subtle slow shimmer
        sig *= 0.88 + 0.12 * np.sin(2 * np.pi * (0.28 + idx * 0.07) * t)
        lc, rc = _pan_stereo(sig * env * 0.09, pan)
        l_out += lc
        r_out += rc

    return l_out, r_out


def main() -> int:
    OUT_WAV.parent.mkdir(parents=True, exist_ok=True)
    mix_l = np.zeros(N, dtype=np.float64)
    mix_r = np.zeros(N, dtype=np.float64)

    # 1. Heart tap pop + sparkle chime right at 1.00s
    _add(mix_l, mix_r, 1.00, make_tap_pop(), pan=0.0, gain=0.95)
    _add(mix_l, mix_r, 1.02, make_sparkle_chime(), pan=0.0, gain=0.72)

    # 2. Rising firework launch whoosh (1.12s -> 1.74s)
    _add(mix_l, mix_r, 1.12, make_whoosh(), pan=0.0, gain=0.65)

    # 3. Stereo-panned sky fireworks synced exactly to NewYearSkylineHUD.tsx
    bursts = [
        (1.75, 0.00, 1.05),   # Center grand gold crown burst
        (2.35, -0.58, 0.78),  # Left pink & gold bloom
        (3.05, 0.58, 0.82),   # Right emerald & gold bloom
        (4.35, -0.42, 0.72),  # Upper-left cyan & amber bloom
        (5.40, 0.45, 0.80),   # Upper-right hot-pink & gold bloom
    ]
    for ts, pan, inten in bursts:
        _add(mix_l, mix_r, ts, make_firework(inten), pan=pan, gain=0.72)

    # 4. Warm hopeful major-9th bell chord from 2.00s -> 7.90s
    ch_l, ch_r = make_warm_chord()
    i0 = int(2.00 * SR)
    i1 = min(N, i0 + len(ch_l))
    mix_l[i0:i1] += ch_l[: i1 - i0]
    mix_r[i0:i1] += ch_r[: i1 - i0]

    # Soft limiter & normalize cleanly to -1.5 dBFS peak
    stereo = np.stack([mix_l, mix_r], axis=1)
    peak = float(np.max(np.abs(stereo))) or 1.0
    if peak > 0.84:
        stereo = stereo * (0.84 / peak)

    pcm = np.clip(stereo * 32767.0, -32768, 32767).astype(np.int16)
    with wave.open(str(OUT_WAV), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())

    print(f"Saved stereo SFX: {OUT_WAV} ({DURATION:.1f}s, {SR}Hz, peak={peak:.2f})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

