"""
run.py
======
One-command CLI for the `d:\\telemetry-video` HUD pipeline.

Example usage:
  .\\.venv\\Scripts\\python.exe run.py input/clip.mp4 --preset face-audio

Helpful flags:
  --skip-extract   Reuse existing `src/data/telemetry.json` (great after editing `cues.json`).
  --stills-only    Only render verification PNG stills in `output/` (skip full MP4 render).
  --overwrite-cues Regenerate `src/data/cues.json` from preset defaults.

Where to add new presets:
  1. Build `analyze/extract_<preset>.py` and `src/templates/<Preset>HUD.tsx`.
  2. Add an entry to `PRESET_CONFIG` below mapping the preset name to its Remotion
     composition ID and extractor function.
"""

from __future__ import annotations

import argparse
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Callable, Dict, Tuple

from analyze.common import (
    DATA_DIR,
    OUTPUT_DIR,
    PROJECT_ROOT,
    ensure_default_cues,
    ensure_dirs,
    prepare_playback_video,
    write_json,
)
from analyze.extract_face_audio import extract_face_audio
from analyze.extract_gaze import extract_gaze
from analyze.extract_sports import extract_sports

# Map CLI preset name -> (Remotion Composition ID, extractor function)
PRESET_CONFIG: Dict[str, Tuple[str, Callable[..., dict]]] = {
    "face-audio": ("FaceAudioHUD", extract_face_audio),
    "gaze": ("GazeHUD", extract_gaze),
    "sports": ("SportsHUD", extract_sports),
}

# Folder-based auto-routing: drop clips in input/<preset>/ to auto-select that preset
FOLDER_PRESET_MAP = {
    "face-audio": "face-audio",
    "gaze": "gaze",
    "sports": "sports",
}


def _npx_cmd() -> str:
    """Resolve `npx` (or `npx.cmd` on Windows) reliably."""
    return shutil.which("npx.cmd") or shutil.which("npx") or "npx"


def _render_verification_stills(
    composition_id: str,
    preset: str,
    clip_stem: str,
    frame_count: int,
    sample_frames: list[int] | None = None,
) -> None:
    """Render 3 verification still frames into `output/<preset>/` for a quick visual check."""
    npx = _npx_cmd()
    preset_out_dir = OUTPUT_DIR / preset
    preset_out_dir.mkdir(parents=True, exist_ok=True)
    last_frame = max(0, frame_count - 1)
    if sample_frames is None:
        sample_frames = sorted(
            {
                0,
                max(0, last_frame // 2),
                max(0, int(last_frame * 0.85)),
            }
        )

    for idx, frame_num in enumerate(sample_frames, start=1):
        out_png = preset_out_dir / f"verify_{clip_stem}_{idx}_f{frame_num}.png"
        print(f"Rendering verification still {idx}/{len(sample_frames)}: {out_png.name}")
        cmd = [
            npx,
            "remotion",
            "still",
            composition_id,
            str(out_png),
            f"--frame={frame_num}",
        ]
        subprocess.run(cmd, cwd=str(PROJECT_ROOT), check=True)


def _render_video(composition_id: str, preset: str, clip_stem: str) -> Path:
    """Render the full annotated video to `output/<preset>/<name>.mp4`."""
    npx = _npx_cmd()
    preset_out_dir = OUTPUT_DIR / preset
    preset_out_dir.mkdir(parents=True, exist_ok=True)
    out_mp4 = preset_out_dir / f"{clip_stem}.mp4"
    print(f"Rendering final video: {out_mp4}")
    cmd = [
        npx,
        "remotion",
        "render",
        composition_id,
        str(out_mp4),
    ]
    subprocess.run(cmd, cwd=str(PROJECT_ROOT), check=True)
    return out_mp4


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Turn a raw video inside input/ into a telemetry HUD video in output/."
    )
    parser.add_argument("video", help="Path to source video (e.g. input/clip.mp4)")
    parser.add_argument(
        "--preset",
        required=False,
        choices=["face-audio", "sports", "gaze"],
        help="Which telemetry HUD preset to run (auto-detected if clip sits in input/<preset>/)",
    )
    parser.add_argument(
        "--subject",
        default="left",
        choices=["left", "right", "auto"],
        help="For gaze preset with two people in frame: which person to track (default: left)",
    )
    parser.add_argument(
        "--max-seconds",
        type=float,
        default=None,
        help="Optional trim length in seconds (default: full video length)",
    )
    parser.add_argument(
        "--slowmo-start",
        type=float,
        default=None,
        help="Start timestamp (seconds) for the Rewind + ⅓x replay highlight moment",
    )
    parser.add_argument(
        "--slowmo-duration",
        type=float,
        default=1.6,
        help="Duration (seconds) of the highlight moment replayed in ⅓x slow motion",
    )
    parser.add_argument(
        "--no-replay",
        action="store_true",
        help="Play the full clip once at 1x with live HUD + chart (skip Rewind + ⅓x)",
    )
    parser.add_argument(
        "--no-tracking",
        action="store_true",
        help="For sports preset: hide pose tracking brackets/reticles in SportsHUD",
    )
    parser.add_argument(
        "--skip-extract",
        action="store_true",
        help="Skip Python extraction and reuse the current src/data/telemetry.json",
    )
    parser.add_argument(
        "--stills-only",
        action="store_true",
        help="Only render verification still PNGs without rendering the final MP4",
    )
    parser.add_argument(
        "--overwrite-cues",
        action="store_true",
        help="Overwrite src/data/cues.json with fresh preset defaults",
    )
    args = parser.parse_args()

    ensure_dirs()

    video_path = Path(args.video)
    if not video_path.is_absolute():
        video_path = (PROJECT_ROOT / video_path).resolve()

    if not video_path.exists():
        print(f"Source video not found: {video_path}", file=sys.stderr)
        return 1

    # Auto-route preset from parent folder name (`input/gaze/`, `input/face-audio/`, `input/sports/`)
    chosen_preset = args.preset
    if not chosen_preset:
        parent_name = video_path.parent.name.lower()
        chosen_preset = FOLDER_PRESET_MAP.get(parent_name)
    if not chosen_preset:
        print(
            "Could not detect preset automatically. Pass --preset <face-audio|sports|gaze> "
            "or place the clip inside input/face-audio/, input/gaze/, or input/sports/.",
            file=sys.stderr,
        )
        return 1

    if chosen_preset not in PRESET_CONFIG:
        print(
            f"The '{chosen_preset}' preset is scaffolded next. "
            f"Available right now: {', '.join(PRESET_CONFIG.keys())}.",
            file=sys.stderr,
        )
        return 1

    composition_id, extractor = PRESET_CONFIG[chosen_preset]

    telemetry_path = DATA_DIR / "telemetry.json"
    frame_count = 60

    if not args.skip_extract:
        print(f"Extracting '{chosen_preset}' telemetry on CPU ...")
        if chosen_preset == "gaze":
            # `extract_gaze` writes its own composite video (full video by default)
            telemetry = extractor(
                video_path,
                "",
                subject=args.subject,
                max_seconds=args.max_seconds,
                slowmo_start=args.slowmo_start,
                slowmo_duration=args.slowmo_duration,
                no_replay=args.no_replay,
            )
        else:
            print(f"Preparing Remotion playback copy for {video_path.name} ...")
            video_src = prepare_playback_video(video_path)
            telemetry = extractor(video_path, video_src)
        write_json(telemetry_path, telemetry)
        frame_count = int(telemetry["meta"]["frameCount"])
        duration_sec = float(telemetry["meta"]["durationSec"])
        print(f"Saved {telemetry_path} ({frame_count} frames, {duration_sec:.2f}s)")
    else:
        import json

        with telemetry_path.open("r", encoding="utf-8") as handle:
            existing = json.load(handle)
        frame_count = int(existing["meta"]["frameCount"])
        duration_sec = float(existing["meta"]["durationSec"])
        print(f"Reusing {telemetry_path} ({frame_count} frames)")

    cues_path = ensure_default_cues(chosen_preset, duration_sec, overwrite=args.overwrite_cues)
    if args.no_tracking and chosen_preset == "sports":
        import json

        with cues_path.open("r", encoding="utf-8") as handle:
            cues_obj = json.load(handle)
        cues_obj["showTracking"] = False
        write_json(cues_path, cues_obj)
    print(f"Cues ready at {cues_path}")

    # For `gaze`, sample one frame squarely inside each phase (1x, Rewind, ⅓x)
    sample_frames = None
    if chosen_preset == "gaze":
        import json

        with telemetry_path.open("r", encoding="utf-8") as handle:
            t_data = json.load(handle)
        fps = float(t_data["meta"].get("fps", 30))
        segments = t_data.get("segments", [])
        if len(segments) >= 3:
            sample_frames = [
                max(0, int(round(((s["startSec"] + s["endSec"]) * 0.5) * fps)))
                for s in segments[:3]
            ]

    _render_verification_stills(composition_id, chosen_preset, video_path.stem, frame_count, sample_frames=sample_frames)

    if not args.stills_only:
        out_mp4 = _render_video(composition_id, chosen_preset, video_path.stem)
        print(f"Done! Your rendered video is ready at {out_mp4}")
    else:
        print(f"Done! Verification stills saved in {OUTPUT_DIR / chosen_preset}.")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())

