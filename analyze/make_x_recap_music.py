"""
analyze/make_x_recap_music.py
=============================
Synthesizes an original, uplifting 30.0-second 48kHz stereo instrumental track
plus frame-synced scene transition SFX for `src/templates/XRecap2026HUD.tsx`.

Musical arc (zero copyright, zero voice):
  - Warm hopeful progression: Cmaj7 -> G -> Am7 -> Fmaj7
  - Soft shimmering synth pads + delicate plucked arpeggio notes
  - Gentle heartbeat pulse kick entering during Act 3 (9.2s)
  - Subtle soft transition whooshes at 4.0s, 9.2s, 14.4s, 19.6s, 24.6s
  - Heart-tap sparkle chime + gentle distant firework bloom at 25.2s
  - Smooth fade-out into silence at 30.0s

Output:
  `public/audio/x_2026_recap_music.wav`
"""

from __future__ import annotations

import wave
from pathlib import Path
from typing import Tuple

import numpy as np

PROJECT_ROOT = Path(__file__).resolve().parent.parent
OUT_WAV = PROJECT_ROOT / "public" / "audio" / "x_2026_recap_music.wav"

SR = 48000
DURATION = 30.0
N = int(SR * DURATION)
rng = np.random.default_rng(202612)


def _pan(mono: np.ndarray, p: float) -> Tuple[np.ndarray, np.ndarray]:
    p = float(np.clip(p, -1.0, 1.0))
    ang = (p + 1.0) * (np.pi / 4.0)
    return mono * np.cos(ang), mono * np.sin(ang)


def _add(ml: np.ndarray, mr: np.ndarray, start: float, sig: np.ndarray, pan: float = 0.0, gain: float = 1.0) -> None:
    i0 = max(0, int(start * SR))
    if i0 >= N:
        return
    i1 = min(N, i0 + len(sig))
    lc, rc = _pan(sig[: i1 - i0] * gain, pan)
    ml[i0:i1] += lc
    mr[i0:i1] += rc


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


def make_pad_chord(freqs: list[float], dur: float) -> Tuple[np.ndarray, np.ndarray]:
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    att = np.clip(t / 0.65, 0.0, 1.0) ** 1.4
    rel = np.clip((dur - t) / 0.75, 0.0, 1.0) ** 1.3
    env = att * rel
    l_out = np.zeros(n)
    r_out = np.zeros(n)
    for idx, f in enumerate(freqs):
        pan = -0.5 + idx * (1.0 / max(1, len(freqs) - 1))
        wave_s = (
            np.sin(2 * np.pi * f * t) * 0.52
            + np.sin(2 * np.pi * (f * 1.0028) * t) * 0.30
            + np.sin(2 * np.pi * (f * 2.0) * t) * 0.12
        )
        wave_s *= 0.9 + 0.1 * np.sin(2 * np.pi * (0.35 + idx * 0.08) * t)
        lc, rc = _pan(wave_s * env * 0.08, pan)
        l_out += lc
        r_out += rc
    return l_out, r_out


def make_pluck(freq: float) -> np.ndarray:
    dur = 0.85
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = np.exp(-t * 4.8) * (1.0 - np.exp(-t * 280.0))
    return (np.sin(2 * np.pi * freq * t) + 0.32 * np.sin(2 * np.pi * freq * 2.0 * t) * np.exp(-t * 5.0)) * env * 0.18


def make_soft_kick() -> np.ndarray:
    dur = 0.24
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    freq = 44.0 + 78.0 * np.exp(-t * 24.0)
    env = np.exp(-t * 14.0) * (1.0 - np.exp(-t * 420.0))
    return np.sin(2 * np.pi * np.cumsum(freq) / SR) * env * 0.30


def make_whoosh() -> np.ndarray:
    dur = 0.52
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    noise = _lowpass(rng.standard_normal(n), 0.16)
    env = np.sin(np.pi * (t / dur)) ** 1.15
    return noise * env * 0.32


def make_sparkle() -> np.ndarray:
    dur = 1.1
    out = np.zeros(int(SR * dur))
    notes = [(0.00, 1046.5), (0.06, 1318.5), (0.12, 1568.0), (0.18, 2093.0), (0.25, 2637.0)]
    for off, f in notes:
        i0 = int(off * SR)
        seg = np.linspace(0, dur - off, len(out) - i0, endpoint=False)
        env = np.exp(-seg * 4.2) * (1.0 - np.exp(-seg * 180.0))
        out[i0:] += (np.sin(2 * np.pi * f * seg) + 0.28 * np.sin(2 * np.pi * f * 2 * seg)) * env * 0.18
    return out


def make_soft_boom() -> np.ndarray:
    dur = 1.4
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    bf = 48.0 + 70.0 * np.exp(-t * 15.0)
    boom = np.sin(2 * np.pi * np.cumsum(bf) / SR) * np.exp(-t * 4.6) * 0.34
    puff = _lowpass(rng.standard_normal(n), 0.24) * np.exp(-t * 8.0) * 0.28
    return boom + puff


def main() -> int:
    OUT_WAV.parent.mkdir(parents=True, exist_ok=True)
    mix_l = np.zeros(N, dtype=np.float64)
    mix_r = np.zeros(N, dtype=np.float64)

    # 1. Warm looping chord progression (2.5s per chord = 10s cycle × 3)
    chords = [
        [261.63, 329.63, 392.00, 493.88],  # Cmaj7
        [246.94, 293.66, 392.00, 493.88],  # G/B
        [220.00, 261.63, 329.63, 392.00],  # Am7
        [174.61, 220.00, 261.63, 329.63],  # Fmaj7
    ]
    chord_dur = 2.5
    t_cur = 0.0
    idx = 0
    while t_cur < DURATION - 0.5:
        freqs = chords[idx % len(chords)]
        seg_dur = min(chord_dur + 0.4, DURATION - t_cur)
        cl, cr = make_pad_chord(freqs, seg_dur)
        i0 = int(t_cur * SR)
        i1 = min(N, i0 + len(cl))
        mix_l[i0:i1] += cl[: i1 - i0]
        mix_r[i0:i1] += cr[: i1 - i0]

        # Delicate arpeggio plucks bouncing gently left/right across the chord
        for step in range(4):
            pt = t_cur + step * 0.625
            if pt < DURATION - 0.8:
                note = freqs[(step * 2) % len(freqs)] * (2.0 if step % 2 == 1 else 1.0)
                pan = -0.45 if step % 2 == 0 else 0.45
                _add(mix_l, mix_r, pt, make_pluck(note), pan=pan, gain=0.65)

        t_cur += chord_dur
        idx += 1

    # 2. Gentle warm pulse kick (9.2s -> 24.4s) to lift the energy cleanly
    beat = 9.2
    while beat < 24.4:
        _add(mix_l, mix_r, beat, make_soft_kick(), pan=0.0, gain=0.75)
        beat += 0.625

    # 3. Scene transition soft whooshes (synced to XRecap2026HUD.tsx cuts)
    for cut_sec in [4.0, 9.2, 14.4, 19.6, 24.6]:
        _add(mix_l, mix_r, cut_sec - 0.22, make_whoosh(), pan=0.0, gain=0.82)

    # 4. Crisp subtle node pings during Build in Public & Original Voices
    for ping_t, p_freq, pan in [
        (4.8, 783.99, -0.4),
        (5.5, 987.77, 0.4),
        (6.2, 1046.5, -0.35),
        (6.9, 1318.5, 0.35),
        (10.0, 1046.5, 0.0),
        (11.0, 1174.66, 0.25),
        (15.2, 880.0, -0.3),
        (16.0, 987.77, 0.3),
        (16.8, 1046.5, -0.3),
        (17.6, 1318.5, 0.3),
    ]:
        _add(mix_l, mix_r, ping_t, make_pluck(p_freq), pan=pan, gain=0.55)

    # 5. Closing heart sparkle + warm distant firework bloom
    _add(mix_l, mix_r, 25.15, make_sparkle(), pan=0.0, gain=0.95)
    _add(mix_l, mix_r, 25.20, make_soft_boom(), pan=0.0, gain=0.75)
    _add(mix_l, mix_r, 26.20, make_soft_boom(), pan=-0.5, gain=0.45)
    _add(mix_l, mix_r, 27.10, make_soft_boom(), pan=0.5, gain=0.45)

    # Gentle overall master fade-in (0.4s) & fade-out (2.2s)
    t_all = np.linspace(0, DURATION, N, endpoint=False)
    master_env = np.clip(t_all / 0.4, 0.0, 1.0) * np.clip((DURATION - t_all) / 2.2, 0.0, 1.0)
    mix_l *= master_env
    mix_r *= master_env

    stereo = np.stack([mix_l, mix_r], axis=1)
    peak = float(np.max(np.abs(stereo))) or 1.0
    stereo = stereo * (0.84 / peak)

    pcm = np.clip(stereo * 32767.0, -32768, 32767).astype(np.int16)
    with wave.open(str(OUT_WAV), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())

    print(f"Saved X 2026 recap soundtrack: {OUT_WAV} ({DURATION:.1f}s, peak={peak:.2f})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

