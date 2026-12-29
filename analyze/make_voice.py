"""
analyze/make_voice.py
=====================
Reusable American English voiceover generator for `d:\\telemetry-video`.

Uses `edge-tts` (free, zero API keys) to produce BOTH:
  1. Crisp MP3 narration saved to `public/audio/<name>.mp3`
  2. Exact word-level timestamps saved to `src/data/<name>_captions.json`
     so Remotion can sync punchy 2-4 word captions directly to the spoken rhythm.

Default voice saved for news & explainer videos:
  - `en-US-AndrewNeural` (warm, deep, calm American documentary/news narrator)
  - `rate="+6%"` (natural pacing without sounding rushed)

Other great American English options to try anytime via `--voice`:
  - `en-US-GuyNeural`   (classic American broadcast news anchor)
  - `en-US-BrianNeural` (grounded, conversational storyteller)
  - `en-US-AvaNeural`   (crisp, composed American female narrator)

Example usage:
  .\\.venv\\Scripts\\python.exe analyze/make_voice.py --name us_cuba_narration --text "Early on December twenty-eighth..."
  .\\.venv\\Scripts\\python.exe analyze/make_voice.py --name my_news --file input/predictions/script.txt
"""

from __future__ import annotations

import argparse
import asyncio
import json
from pathlib import Path
from typing import Any, Dict, List

PROJECT_ROOT = Path(__file__).resolve().parent.parent
AUDIO_DIR = PROJECT_ROOT / "public" / "audio"
DATA_DIR = PROJECT_ROOT / "src" / "data"

# Project default: warm, authoritative American English news/explainer voice
DEFAULT_VOICE = "en-US-AndrewNeural"
DEFAULT_RATE = "+6%"


async def generate_voiceover(
    text: str,
    out_audio: Path,
    out_captions: Path,
    voice: str = DEFAULT_VOICE,
    rate: str = DEFAULT_RATE,
) -> List[Dict[str, Any]]:
    """Synthesize MP3 narration and capture exact word-boundary timestamps."""
    import edge_tts

    out_audio.parent.mkdir(parents=True, exist_ok=True)
    out_captions.parent.mkdir(parents=True, exist_ok=True)

    communicate = edge_tts.Communicate(
        text.strip(),
        voice=voice,
        rate=rate,
        boundary="WordBoundary",
    )

    tokens: List[Dict[str, Any]] = []
    with out_audio.open("wb") as audio_file:
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                audio_file.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                start_ms = int(chunk["offset"] / 10_000)
                duration_ms = int(chunk["duration"] / 10_000)
                tokens.append(
                    {
                        "text": chunk["text"],
                        "startMs": start_ms,
                        "endMs": start_ms + duration_ms,
                    }
                )

    out_captions.write_text(
        json.dumps(
            {
                "voice": voice,
                "rate": rate,
                "text": text.strip(),
                "words": tokens,
            },
            indent=2,
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )
    return tokens


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Generate natural American English narration + word timestamps using edge-tts."
    )
    parser.add_argument("--name", required=True, help="Output base name (saves public/audio/<name>.mp3)")
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--text", help="Direct narration script text")
    group.add_argument("--file", help="Path to a .txt script file")
    parser.add_argument("--voice", default=DEFAULT_VOICE, help=f"Edge-TTS voice (default: {DEFAULT_VOICE})")
    parser.add_argument("--rate", default=DEFAULT_RATE, help=f"Speaking speed offset (default: {DEFAULT_RATE})")
    args = parser.parse_args()

    script_text = args.text
    if args.file:
        script_path = Path(args.file)
        if not script_path.is_absolute():
            script_path = (PROJECT_ROOT / script_path).resolve()
        script_text = script_path.read_text(encoding="utf-8")

    out_audio = AUDIO_DIR / f"{args.name}.mp3"
    out_captions = DATA_DIR / f"{args.name}_captions.json"

    tokens = asyncio.run(
        generate_voiceover(
            text=script_text,
            out_audio=out_audio,
            out_captions=out_captions,
            voice=args.voice,
            rate=args.rate,
        )
    )
    dur_sec = (tokens[-1]["endMs"] / 1000.0) if tokens else 0.0
    print(f"Saved voiceover: {out_audio} ({dur_sec:.2f}s, {len(tokens)} words)")
    print(f"Saved captions:  {out_captions}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

