#!/usr/bin/env python3
"""Synthesize the ambient loops. Music tracks are not generated; see docs/audio-licenses.md.

Every buffer is rendered so note tails wrap around the loop point, which makes
each file seamless without an audible seam. Run from the repo root:

    python3 scripts/generate-audio-assets.py
"""

from __future__ import annotations

import math
import os
import subprocess
import tempfile
import wave

import numpy as np

SR = 44100
OUT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "audio")

def lowpass(x: np.ndarray, cutoff: float, order: int = 2) -> np.ndarray:
    spectrum = np.fft.rfft(x)
    freqs = np.fft.rfftfreq(len(x), 1 / SR)
    response = 1 / np.sqrt(1 + (freqs / cutoff) ** (2 * order))
    return np.fft.irfft(spectrum * response, len(x))


def highpass(x: np.ndarray, cutoff: float, order: int = 2) -> np.ndarray:
    spectrum = np.fft.rfft(x)
    freqs = np.fft.rfftfreq(len(x), 1 / SR)
    response = 1 / np.sqrt(1 + (cutoff / np.maximum(freqs, 1e-6)) ** (2 * order))
    return np.fft.irfft(spectrum * response, len(x))


def add_wrapped(buf: np.ndarray, signal: np.ndarray, start: int) -> None:
    """Add a signal at a sample offset, wrapping the tail so loops stay seamless."""
    if len(signal) == 0:
        return
    n = len(buf)
    idx = (np.arange(len(signal)) + start) % n
    np.add.at(buf, idx, signal)


def normalize(stereo: np.ndarray, peak: float) -> np.ndarray:
    current = float(np.max(np.abs(stereo))) or 1.0
    return stereo * (peak / current)


def ambient_loop(kind: str, seconds: float, seed: int) -> np.ndarray:
    rng = np.random.default_rng(seed)
    length = int(round(seconds * SR))
    channels = []
    for channel in range(2):
        buf = np.zeros(length)
        noise = rng.standard_normal(length)
        if kind == "rain":
            bed = lowpass(highpass(noise, 220), 6200)
            bed = bed * (0.8 + 0.2 * np.sin(2 * math.pi * 0.07 * np.arange(length) / SR + channel))
            add_wrapped(buf, bed * 0.30, 0)
            for _ in range(int(seconds * 5)):
                start = int(rng.uniform(0, length))
                burst = rng.standard_normal(int(0.05 * SR)) * np.exp(-np.arange(int(0.05 * SR)) / (0.012 * SR))
                add_wrapped(buf, highpass(burst, 1600) * rng.uniform(0.02, 0.05), start)
        elif kind == "fireplace":
            brown = np.cumsum(rng.standard_normal(length))
            brown = lowpass(brown / (np.max(np.abs(brown)) or 1), 320)
            add_wrapped(buf, brown * 0.42, 0)
            for _ in range(int(seconds * 1.6)):
                start = int(rng.uniform(0, length))
                dur = int(rng.uniform(0.02, 0.09) * SR)
                crackle = rng.standard_normal(dur) * np.exp(-np.arange(dur) / (dur * 0.28))
                add_wrapped(buf, (lowpass(crackle, 3200) - lowpass(crackle, 700)) * rng.uniform(0.05, 0.13), start)
        elif kind == "vinyl":
            pink = lowpass(noise, 7500)
            add_wrapped(buf, pink * 0.10, 0)
            hum = 0.012 * np.sin(2 * math.pi * 55 * np.arange(length) / SR)
            add_wrapped(buf, hum, 0)
            for _ in range(int(seconds * 2.2)):
                start = int(rng.uniform(0, length))
                dur = int(0.006 * SR)
                pop = rng.standard_normal(dur) * np.exp(-np.arange(dur) / (dur * 0.3))
                add_wrapped(buf, pop * rng.uniform(0.03, 0.07), start)
        elif kind == "cafe":
            murmur = lowpass(highpass(noise, 180), 1400)
            slow = 0.55 + 0.45 * np.sin(2 * math.pi * 0.11 * np.arange(length) / SR + channel * 1.7)
            add_wrapped(buf, murmur * slow * 0.22, 0)
            for _ in range(int(seconds * 0.5)):
                start = int(rng.uniform(0, length))
                dur = int(0.18 * SR)
                t = np.arange(dur) / SR
                clink = (np.sin(2 * math.pi * rng.uniform(2100, 3100) * t) + 0.5 * np.sin(2 * math.pi * rng.uniform(3800, 4600) * t))
                add_wrapped(buf, clink * np.exp(-t / 0.05) * rng.uniform(0.02, 0.05), start)
        else:
            raise ValueError(kind)
        channels.append(buf)
    return normalize(np.stack(channels, axis=1), 0.72)


def write_mp3(stereo: np.ndarray, path: str, bitrate: str = "112k") -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    pcm = np.clip(stereo, -1.0, 1.0)
    interleaved = (pcm * 32767).astype("<i2").tobytes()
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        wav_path = tmp.name
    try:
        with wave.open(wav_path, "wb") as handle:
            handle.setnchannels(2)
            handle.setsampwidth(2)
            handle.setframerate(SR)
            handle.writeframes(interleaved)
        subprocess.run(
            [
                "ffmpeg", "-y", "-loglevel", "error", "-i", wav_path,
                "-codec:a", "libmp3lame", "-b:a", bitrate, "-ar", str(SR), "-ac", "2",
                "-write_xing", "0", path,
            ],
            check=True,
        )
    finally:
        os.unlink(wav_path)
    print(f"wrote {path} ({os.path.getsize(path) / 1024:.0f} KB)")


AMBIENTS = [
    ("rain.mp3", "rain", 26.0, 101),
    ("fireplace.mp3", "fireplace", 28.0, 202),
    ("vinyl.mp3", "vinyl", 24.0, 303),
    ("cafe.mp3", "cafe", 27.0, 404),
]


def main() -> None:
    for filename, kind, seconds, seed in AMBIENTS:
        write_mp3(ambient_loop(kind, seconds, seed), os.path.join(OUT_DIR, filename), "96k")


if __name__ == "__main__":
    main()
