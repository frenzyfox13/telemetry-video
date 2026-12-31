"""
analyze/make_newyear_20s_sfx.py
===============================
Synthesizes a joyful, copyright-free 20.0-second 48kHz stereo sound track
synced frame-for-frame to `src/templates/NewYearParty20sHUD.tsx`:

  - 0.4–3.0s: Soft cozy chime pops as 2026 memory emojis appear
  - 3.6–6.0s: Midnight countdown clock ticks (5, 4, 3, 2, 1)
  - 7.60s:    Crisp heart-tap pop + bright sparkle arpeggio
  - 9.35s:    Champagne cork pop + sparkling fizz
  - 10.50s:   Crystal glasses clink chime (🥂)
  - 11.65s:   Party popper snap + confetti rush (🎉)
  - 12.80s:   Rocket launch whoosh leading into the skyline finale
  - 13.85s–18.3s: 7 stereo-panned fireworks matching their sky X position
  - 14.0s–19.8s: Warm joyful Cmaj9 bell pad chord fading cleanly to silence

Output:
  `public/audio/new_year_20s_sfx.wav`
"""

from __future__ import annotations

import wave
from pathlib import Path
from typing import Tuple

import numpy as np

PROJECT_ROOT = Path(__file__).resolve().parent.parent
OUT_WAV = PROJECT_ROOT / "public" / "audio" / "new_year_20s_sfx.wav"

SR = 48000
DURATION = 20.0
N = int(SR * DURATION)
rng = np.random.default_rng(202701)


def _pan_stereo(mono: np.ndarray, pan: float) -> Tuple[np.ndarray, np.ndarray]:
    p = float(np.clip(pan, -1.0, 1.0))
    angle = (p + 1.0) * (np.pi / 4.0)
    return mono * np.cos(angle), mono * np.sin(angle)


def _add(mix_l: np.ndarray, mix_r: np.ndarray, start_sec: float, mono: np.ndarray, pan: float = 0.0, gain: float = 1.0) -> None:
    i0 = max(0, int(start_sec * SR))
    if i0 >= N:
        return
    i1 = min(N, i0 + len(mono))
    chunk = mono[: i1 - i0] * gain
    lc, rc = _pan_stereo(chunk, pan)
    mix_l[i0:i1] += lc
    mix_r[i0:i1] += rc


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


def make_soft_blip(freq: float) -> np.ndarray:
    dur = 0.22
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = np.exp(-t * 18.0) * (1.0 - np.exp(-t * 320.0))
    return (np.sin(2 * np.pi * freq * t) + 0.25 * np.sin(2 * np.pi * freq * 2.0 * t)) * env * 0.28


def make_tick(pitch: float = 1.0) -> np.ndarray:
    dur = 0.12
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = np.exp(-t * 48.0) * (1.0 - np.exp(-t * 800.0))
    click = np.sin(2 * np.pi * (880.0 * pitch) * t) * 0.55 + np.sin(2 * np.pi * (1760.0 * pitch) * t) * 0.25
    return click * env * 0.55


def make_tap_pop() -> np.ndarray:
    dur = 0.15
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    freq = 440.0 + 960.0 * np.exp(-t * 36.0)
    env = np.exp(-t * 32.0) * (1.0 - np.exp(-t * 420.0))
    return np.sin(2 * np.pi * np.cumsum(freq) / SR) * env * 0.65


def make_sparkle_chime() -> np.ndarray:
    dur = 0.95
    out = np.zeros(int(SR * dur))
    notes = [(0.00, 1046.5), (0.05, 1318.5), (0.10, 1568.0), (0.15, 2093.0), (0.21, 2637.0)]
    for offset, f in notes:
        i0 = int(offset * SR)
        seg = np.linspace(0, dur - offset, len(out) - i0, endpoint=False)
        env = np.exp(-seg * 4.8) * (1.0 - np.exp(-seg * 200.0))
        out[i0:] += (np.sin(2 * np.pi * f * seg) + 0.3 * np.sin(2 * np.pi * f * 2.0 * seg)) * env * 0.20
    return out


def make_cork_pop() -> np.ndarray:
    """Champagne cork pop + joyful fizzy bubble spray."""
    dur = 1.05
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    # Hollow cork thump/pop
    freq = 220.0 + 620.0 * np.exp(-t * 42.0)
    pop = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t * 28.0) * (1.0 - np.exp(-t * 600.0)) * 0.85
    # Bubbly fizz spray
    fizz_noise = rng.standard_normal(n) - _lowpass(rng.standard_normal(n), 0.12)
    fizz_env = np.exp(-t * 3.4) * np.clip((t - 0.03) / 0.05, 0.0, 1.0)
    fizz = fizz_noise * fizz_env * 0.20
    return pop + fizz


def make_glass_clink() -> np.ndarray:
    """Two crisp crystal champagne glasses clinking."""
    dur = 1.15
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    partials = [(2480.0, 0.45, 5.2), (3710.0, 0.28, 7.0), (5240.0, 0.16, 10.5)]
    sig = np.zeros_like(t)
    for f, amp, dec in partials:
        env = np.exp(-t * dec) * (1.0 - np.exp(-t * 500.0))
        sig += np.sin(2 * np.pi * f * t) * env * amp
    return sig


def make_popper_burst() -> np.ndarray:
    """Snappy party popper snap + fluttering confetti rush."""
    dur = 0.72
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    snap = _lowpass(rng.standard_normal(n), 0.5) * np.exp(-t * 32.0) * 0.9
    rush = _lowpass(rng.standard_normal(n), 0.25) * np.exp(-t * 5.2) * np.clip((t - 0.02) / 0.04, 0, 1) * 0.35
    return snap + rush


def make_whoosh() -> np.ndarray:
    dur = 0.92
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    filtered = _lowpass(rng.standard_normal(n), 0.14)
    f_whistle = 460.0 + 1480.0 * (t / dur) ** 1.35
    whistle = np.sin(2 * np.pi * np.cumsum(f_whistle) / SR) * 0.08
    env = np.sin(np.pi * (t / dur)) ** 0.85
    return (filtered * 0.48 + whistle) * env


def make_firework(intensity: float = 1.0) -> np.ndarray:
    dur = 1.80
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    boom_freq = 46.0 + 95.0 * np.exp(-t * 14.0)
    boom_env = np.exp(-t * 4.0) * (1.0 - np.exp(-t * 160.0))
    boom = np.sin(2 * np.pi * np.cumsum(boom_freq) / SR) * boom_env * 0.65

    burst = _lowpass(rng.standard_normal(n), 0.28) * np.exp(-t * 9.0) * (1.0 - np.exp(-t * 220.0)) * 0.62

    crackle = np.zeros(n)
    for _ in range(int(40 * intensity)):
        pt = float(rng.uniform(0.08, 1.38))
        pi = int(pt * SR)
        pd = int(SR * rng.uniform(0.006, 0.018))
        if pi + pd >= n:
            continue
        seg = np.linspace(0, pd / SR, pd, endpoint=False)
        env = np.exp(-seg * rng.uniform(220, 420))
        crackle[pi : pi + pd] += rng.standard_normal(pd) * env * float(rng.uniform(0.18, 0.50)) * (1.0 - pt / 1.55)

    return (boom + burst + crackle) * intensity


def make_warm_chord(dur: float = 6.2) -> Tuple[np.ndarray, np.ndarray]:
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    freqs = [261.63, 392.00, 493.88, 587.33, 659.25]
    pans = [-0.45, -0.15, 0.15, 0.42, 0.0]
    attack = np.clip(t / 0.85, 0.0, 1.0) ** 1.5
    release = np.clip((dur - t) / 2.2, 0.0, 1.0) ** 1.4
    env = attack * release

    l_out = np.zeros(n)
    r_out = np.zeros(n)
    for idx, (f, pan) in enumerate(zip(freqs, pans)):
        sig = (
            np.sin(2 * np.pi * f * t) * 0.55
            + np.sin(2 * np.pi * (f * 1.0025) * t) * 0.30
            + np.sin(2 * np.pi * (f * 2.0) * t) * 0.12 * np.exp(-t * 0.45)
        )
        sig *= 0.88 + 0.12 * np.sin(2 * np.pi * (0.3 + idx * 0.06) * t)
        lc, rc = _pan_stereo(sig * env * 0.095, pan)
        l_out += lc
        r_out += rc
    return l_out, r_out


def main() -> int:
    OUT_WAV.parent.mkdir(parents=True, exist_ok=True)
    mix_l = np.zeros(N, dtype=np.float64)
    mix_r = np.zeros(N, dtype=np.float64)

    # 1. Goodbye 2026 memory emoji pops
    for ts, f, pan in [
        (0.45, 523.25, -0.45),
        (0.85, 587.33, 0.42),
        (1.25, 659.25, -0.30),
        (1.65, 783.99, 0.35),
        (2.05, 880.00, -0.18),
        (2.45, 1046.50, 0.18),
    ]:
        _add(mix_l, mix_r, ts, make_soft_blip(f), pan=pan, gain=0.62)

    # 2. Midnight countdown clock ticks (5, 4, 3, 2, 1)
    for idx, ts in enumerate([3.6, 4.2, 4.8, 5.4, 6.0]):
        _add(mix_l, mix_r, ts, make_tick(0.92 + idx * 0.08), pan=0.0, gain=0.72)

    # 3. Heart tap pop + sparkle chime
    _add(mix_l, mix_r, 7.60, make_tap_pop(), pan=0.0, gain=0.92)
    _add(mix_l, mix_r, 7.62, make_sparkle_chime(), pan=0.0, gain=0.78)

    # 4. Festive emoji moments (champagne pop -> clink -> popper -> launch!)
    _add(mix_l, mix_r, 9.35, make_cork_pop(), pan=-0.12, gain=0.88)
    _add(mix_l, mix_r, 10.50, make_glass_clink(), pan=0.14, gain=0.82)
    _add(mix_l, mix_r, 11.65, make_popper_burst(), pan=0.0, gain=0.82)
    _add(mix_l, mix_r, 12.80, make_whoosh(), pan=0.0, gain=0.68)

    # 5. Grand Midnight Skyline stereo fireworks
    bursts = [
        (13.85, 0.00, 1.05),   # Grand gold crown center
        (14.55, -0.58, 0.80),  # Left pink bloom
        (15.25, 0.58, 0.85),   # Right emerald bloom
        (16.05, -0.38, 0.78),  # Upper-left cyan bloom
        (16.85, 0.42, 0.82),   # Upper-right rose bloom
        (17.65, -0.18, 0.74),  # Center-left gold sparkle
        (18.35, 0.22, 0.78),   # Center-right champagne finale
    ]
    for ts, pan, inten in bursts:
        _add(mix_l, mix_r, ts, make_firework(inten), pan=pan, gain=0.72)

    # 6. Warm hopeful chord blooming under Happy New Year 2027
    ch_l, ch_r = make_warm_chord(dur=6.0)
    i0 = int(13.95 * SR)
    i1 = min(N, i0 + len(ch_l))
    mix_l[i0:i1] += ch_l[: i1 - i0]
    mix_r[i0:i1] += ch_r[: i1 - i0]

    stereo = np.stack([mix_l, mix_r], axis=1)
    peak = float(np.max(np.abs(stereo))) or 1.0
    if peak > 0.86:
        stereo = stereo * (0.86 / peak)

    pcm = np.clip(stereo * 32767.0, -32768, 32767).astype(np.int16)
    with wave.open(str(OUT_WAV), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())

    print(f"Saved 20s stereo party SFX: {OUT_WAV} ({DURATION:.1f}s, peak={peak:.2f})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

