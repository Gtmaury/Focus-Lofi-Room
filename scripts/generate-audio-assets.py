#!/usr/bin/env python3
"""Build the bundled ambient loops and the 64 kbps music tracks from their CC0 recordings.

    python3 scripts/generate-audio-assets.py

Downloads each source, processes it, and writes the same file to assets/audio/ and public/audio/.
Needs curl, ffmpeg and numpy. Sources and licenses: docs/audio-licenses.md.

warm-fuzz, projector-screen, wave-maker and a-little-shade are not rebuilt here: their files are
kept byte for byte.
"""

from __future__ import annotations

import re
import shutil
import subprocess
import tempfile
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SR = 44100
LOOP_SECONDS = 24.0
CROSSFADE_SECONDS = 2.0
KNEE, CEILING = 0.45, 0.7
PEAK = 0.85

FREESOUND = "https://cdn.freesound.org/previews"
# name -> (source, start of the used window in seconds, target LUFS)
AMBIENTS = {
    "rain": (f"{FREESOUND}/584/584945_1481531-hq.mp3", 39.0, -19.0),
    "fireplace": (f"{FREESOUND}/718/718202_9307732-hq.mp3", 1.0, -17.5),
    "vinyl": (f"{FREESOUND}/493/493122_10638781-hq.mp3", 0.5, -19.0),
    "cafe": (f"{FREESOUND}/689/689957_2800886-hq.mp3", 131.25, -19.0),
}

FMA = "https://files.freemusicarchive.org/storage-freemusicarchive-org/tracks"
TRACK_SECONDS = 92
MUSIC = {
    "still-life": f"{FMA}/X2xAunfMENT4KSm1XpnQC2qUUC4hcMVbDXBMw9GI.mp3",
    "bubbles": f"{FMA}/zh5usndkyEfVvKOz8dvsrCd1Ga0jfz4xIcLUendD.mp3",
    "one-night-in-france": f"{FMA}/hgY8pG5KicULRbUJjUVavqs1h53lNSHdLptPoCwS.mp3",
    "tokyo-sunset": f"{FMA}/Xnd9Hr5AVzB68IlWcImKtXPlwCePD2G2m8ZFSVj4.mp3",
    "snow-drift": f"{FMA}/K0WPofXI9S27E24ORSKxrYhlyFe2g7zldVkmR6KF.mp3",
}


def run(*args: str) -> subprocess.CompletedProcess:
    return subprocess.run(args, check=True, capture_output=True)


def fetch(url: str, folder: Path) -> Path:
    path = folder / url.rsplit("/", 1)[-1]
    run("curl", "-fsSL", "-A", "Mozilla/5.0", "-o", str(path), url)
    return path


def decode(path: Path) -> np.ndarray:
    raw = run("ffmpeg", "-v", "error", "-i", str(path), "-af", "highpass=f=40,lowpass=f=14000", "-ac", "2", "-ar", str(SR), "-f", "f32le", "-")
    return np.frombuffer(raw.stdout, np.float32).astype(np.float64).reshape(-1, 2)


def loudness(samples: np.ndarray) -> float:
    result = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-af", "ebur128", "-f", "null", "-"],
        input=samples.astype(np.float32).tobytes(),
        check=True,
        capture_output=True,
    )
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", result.stderr.decode())[-1])


def soft_limit(samples: np.ndarray) -> np.ndarray:
    span = CEILING - KNEE
    limited = np.sign(samples) * (KNEE + span * np.tanh((np.abs(samples) - KNEE) / span))
    return np.where(np.abs(samples) > KNEE, limited, samples)


def seamless_loop(source: np.ndarray, start: float) -> np.ndarray:
    length, fade = int(LOOP_SECONDS * SR), int(CROSSFADE_SECONDS * SR)
    window = source[int(start * SR) : int(start * SR) + length + fade]
    assert len(window) == length + fade, "source is shorter than the loop window"
    loop = window[fade:].copy()
    # Equal-power: the tail fades into the audio that precedes the loop's first sample.
    angle = np.linspace(0, np.pi / 2, fade)[:, None]
    loop[-fade:] = window[length:] * np.cos(angle) + window[:fade] * np.sin(angle)
    return loop


def quietest_seam(loop: np.ndarray) -> np.ndarray:
    """A loop can start anywhere, so start it where the waveform is closest to silence."""
    level = np.abs(loop).sum(axis=1)
    return np.roll(loop, -int(np.argmin(level + np.roll(level, 1))), axis=0)


def publish(path: Path, name: str) -> None:
    for folder in ("assets/audio", "public/audio"):
        shutil.copyfile(path, ROOT / folder / name)
    print(f"wrote {name} ({path.stat().st_size / 1e3:.0f} KB)")


def build_ambient(name: str, folder: Path) -> None:
    url, start, target = AMBIENTS[name]
    loop = seamless_loop(decode(fetch(url, folder)), start)
    # The limiter lowers loudness a little, so settle the gain over a few passes.
    gain = 10 ** ((target - loudness(loop)) / 20)
    for _ in range(3):
        gain *= 10 ** ((target - loudness(soft_limit(loop * gain))) / 20)
    encode_under_peak(quietest_seam(soft_limit(loop * gain)), name, folder)


def encode_under_peak(samples: np.ndarray, name: str, folder: Path) -> None:
    """MP3 overshoots on sharp crackles, so turn down just those spots until the decoded peak fits."""
    pcm, mp3 = folder / f"{name}.f32", folder / f"{name}.mp3"
    dip = np.hanning(int(0.012 * SR))
    for _ in range(10):
        samples.astype(np.float32).tofile(pcm)
        run("ffmpeg", "-y", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", str(pcm), "-map_metadata", "-1", "-b:a", "96k", str(mp3))
        raw = run("ffmpeg", "-v", "error", "-i", str(mp3), "-f", "f32le", "-ac", "2", "-ar", str(SR), "-")
        decoded = np.abs(np.frombuffer(raw.stdout, np.float32).reshape(-1, 2)).max(axis=1)
        if decoded.max() < PEAK:
            publish(mp3, mp3.name)
            return
        hot = np.zeros(len(samples))
        hot[np.flatnonzero(decoded[: len(samples)] >= PEAK)] = 1
        reduction = np.minimum(np.convolve(hot, dip, mode="same"), 1)
        samples = samples * (1 - 0.3 * reduction)[:, None]
    raise SystemExit(f"{name}: decoded peak stays above {PEAK}")


def build_music(track: str, folder: Path) -> None:
    source = fetch(MUSIC[track], folder)
    mp3 = folder / f"lofi-{track}.mp3"
    fade = f"loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=out:st={TRACK_SECONDS - 6}:d=6"
    run("ffmpeg", "-y", "-v", "error", "-i", str(source), "-t", str(TRACK_SECONDS), "-vn", "-map_metadata", "-1", "-af", fade, "-ar", str(SR), "-ac", "2", "-b:a", "64k", str(mp3))
    publish(mp3, mp3.name)


def main() -> None:
    with tempfile.TemporaryDirectory() as tmp:
        for name in AMBIENTS:
            build_ambient(name, Path(tmp))
        for track in MUSIC:
            build_music(track, Path(tmp))


if __name__ == "__main__":
    main()
