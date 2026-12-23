#!/usr/bin/env python3
"""Check bundled audio: music duration and pairwise distinctness, and the ambient loops.

    python3 scripts/check-audio-tracks.py                    # the bundled tracks
    python3 scripts/check-audio-tracks.py a.mp3 b.mp3 ...    # any files

Four measures are computed for every pair of tracks:

  timbre   cosine of the mean MFCC vectors (coefficients 1-12, loudness excluded)
  spectrum cosine of the mean mel power spectra
  harmony  correlation of the mean chroma vectors (which pitch classes dominate)
  tempo    relative BPM difference, from onset autocorrelation

A pair counts as the same kind of track when it is close on at least three of
the four. Each file's first and second half are compared as a control, to show
what "the same song" scores.

With no arguments, the four ambient loops are also checked: stereo 44.1 kHz,
20 to 30 s, at most 96 kbps and 400 KB, decoded peak under 0.9, loudness from
-20 to -16 LUFS, and a jump of at most 0.01 from the last sample to the first.

Exits non-zero if any check fails.
"""

from __future__ import annotations

import itertools
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SR = 22050
FRAME = 2048
HOP = 512
MIN_SECONDS = 60.0
# At or above these, two tracks are "close" on that measure.
CLOSE_TIMBRE = 0.95
CLOSE_SPECTRUM = 0.90
CLOSE_HARMONY = 0.80
CLOSE_TEMPO = 0.04  # relative difference at or below this

AMBIENTS = ("rain", "fireplace", "vinyl", "cafe")


def bundled_files() -> list[Path]:
    manifest = json.loads((ROOT / "assets/audio/tracks.json").read_text())
    return [ROOT / "assets/audio" / Path(track["url"]).name for track in manifest["tracks"]]


def duration(path: Path) -> float:
    out = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)]
    )
    return float(out.decode().strip())


def decode(path: Path) -> np.ndarray:
    raw = subprocess.check_output(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"]
    )
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def check_ambient(path: Path) -> list[str]:
    info = json.loads(
        subprocess.check_output(
            ["ffprobe", "-v", "error", "-show_entries", "stream=sample_rate,channels,bit_rate:format=duration", "-of", "json", str(path)]
        )
    )
    stream, seconds = info["streams"][0], float(info["format"]["duration"])
    raw = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-"])
    samples = np.frombuffer(raw, dtype=np.float32).reshape(-1, int(stream["channels"]))
    report = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-af", "ebur128", "-f", "null", "-"],
        check=True,
        capture_output=True,
        text=True,
    ).stderr
    lufs = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", report)[-1])
    peak = float(np.abs(samples).max())
    seam = float(np.abs(samples[0] - samples[-1]).max())
    kbps, size = int(stream["bit_rate"]) / 1000, path.stat().st_size
    print(f"  {path.name:<16} {seconds:5.1f} s  {kbps:3.0f} kbps  {size / 1e3:4.0f} KB  peak {peak:.3f}  seam {seam:.4f}  {lufs:.1f} LUFS")
    checks = {
        "is not stereo 44.1 kHz": stream["channels"] == 2 and stream["sample_rate"] == "44100",
        "is not 20 to 30 s": 20 <= seconds <= 30,
        "is over 96 kbps": kbps <= 96,
        "is over 400 KB": size <= 400_000,
        "peaks at 0.9 or more": peak < 0.9,
        "has a loop seam over 0.01": seam <= 0.01,
        "is outside -20 to -16 LUFS": -20 <= lufs <= -16,
    }
    return [f"{path.name} {problem}" for problem, ok in checks.items() if not ok]


def spectrogram(signal: np.ndarray) -> np.ndarray:
    count = 1 + (len(signal) - FRAME) // HOP
    index = np.arange(FRAME)[None, :] + HOP * np.arange(count)[:, None]
    return np.abs(np.fft.rfft(signal[index] * np.hanning(FRAME), axis=1)) ** 2


def mel_filters(bands: int = 40) -> np.ndarray:
    def to_mel(f):
        return 2595 * np.log10(1 + f / 700)

    def to_hz(m):
        return 700 * (10 ** (m / 2595) - 1)

    freqs = np.fft.rfftfreq(FRAME, 1 / SR)
    edges = to_hz(np.linspace(to_mel(30), to_mel(SR / 2), bands + 2))
    filters = np.zeros((bands, len(freqs)))
    for i in range(bands):
        low, mid, high = edges[i : i + 3]
        filters[i] = np.clip(np.minimum((freqs - low) / (mid - low), (high - freqs) / (high - mid)), 0, None)
    return filters


def features(signal: np.ndarray) -> dict:
    power = spectrogram(signal)
    power = power[power.sum(axis=1) > power.sum(axis=1).max() * 1e-4]  # skip silence
    mel = power @ mel_filters().T
    logmel = np.log(mel + 1e-10)
    bands = logmel.shape[1]
    dct = np.cos(np.pi / bands * (np.arange(bands) + 0.5)[None, :] * np.arange(13)[:, None])
    mfcc = (logmel @ dct.T)[:, 1:13].mean(axis=0)

    freqs = np.fft.rfftfreq(FRAME, 1 / SR)
    pitched = (freqs > 60) & (freqs < 2000)
    classes = (np.round(12 * np.log2(freqs[pitched] / 440.0)).astype(int) + 9) % 12
    magnitude = np.sqrt(power[:, pitched])
    chroma = np.array([magnitude[:, classes == c].sum() for c in range(12)])

    flux = np.maximum(0, np.diff(logmel, axis=0)).sum(axis=1)
    flux -= flux.mean()
    size = 1 << int(np.ceil(np.log2(2 * len(flux))))
    auto = np.fft.irfft(np.abs(np.fft.rfft(flux, size)) ** 2)[: len(flux)]
    frame_rate = SR / HOP
    lags = np.arange(int(frame_rate * 60 / 160), int(frame_rate * 60 / 60) + 1)
    # A log-normal prior around 90 BPM settles the usual half/double-time ambiguity.
    weight = np.exp(-0.5 * (np.log2(60 * frame_rate / lags / 90) / 0.8) ** 2)
    best = int(lags[np.argmax(auto[lags] * weight)])
    left, mid, right = auto[best - 1], auto[best], auto[best + 1]
    offset = 0.5 * (left - right) / (left - 2 * mid + right) if left - 2 * mid + right else 0.0
    return {"mfcc": mfcc, "mel": mel.mean(axis=0), "chroma": chroma / chroma.sum(), "bpm": 60 * frame_rate / (best + offset)}


def cosine(a: np.ndarray, b: np.ndarray) -> float:
    return float(a @ b / (np.linalg.norm(a) * np.linalg.norm(b)))


def compare(a: dict, b: dict) -> dict:
    result = {
        "timbre": cosine(a["mfcc"], b["mfcc"]),
        "spectrum": cosine(a["mel"], b["mel"]),
        "harmony": float(np.corrcoef(a["chroma"], b["chroma"])[0, 1]),
        "tempo": abs(a["bpm"] - b["bpm"]) / max(a["bpm"], b["bpm"]),
    }
    result["close"] = sum(
        [
            result["timbre"] >= CLOSE_TIMBRE,
            result["spectrum"] >= CLOSE_SPECTRUM,
            result["harmony"] >= CLOSE_HARMONY,
            result["tempo"] <= CLOSE_TEMPO,
        ]
    )
    return result


def row(name: str, r: dict) -> str:
    return (
        f"{name:<52} timbre {r['timbre']:+.2f}  spectrum {r['spectrum']:.2f}  "
        f"harmony {r['harmony']:+.2f}  tempo diff {r['tempo'] * 100:4.1f}%  close {r['close']}/4"
    )


def main() -> int:
    files = [Path(arg) for arg in sys.argv[1:]] or bundled_files()
    failures: list[str] = []
    loaded = {}
    print("Durations and tempo")
    for path in files:
        seconds = duration(path)
        signal = decode(path)
        loaded[path.stem] = (signal, features(signal))
        print(f"  {path.name:<34} {seconds:7.1f} s  {loaded[path.stem][1]['bpm']:6.1f} BPM  {path.stat().st_size / 1e6:.2f} MB")
        if seconds < MIN_SECONDS:
            failures.append(f"{path.name} is {seconds:.1f} s, under {MIN_SECONDS:.0f} s")

    print("\nControl: first half against second half of the same track")
    for name, (signal, _) in loaded.items():
        half = len(signal) // 2
        print("  " + row(name, compare(features(signal[:half]), features(signal[half:]))))

    print("\nPairs of different tracks")
    for a, b in itertools.combinations(loaded, 2):
        result = compare(loaded[a][1], loaded[b][1])
        print("  " + row(f"{a} / {b}", result))
        if result["close"] >= 3:
            failures.append(f"{a} and {b} are close on {result['close']} of 4 measures")

    if len(sys.argv) == 1:
        print("\nAmbient loops")
        for name in AMBIENTS:
            failures += check_ambient(ROOT / "assets/audio" / f"{name}.mp3")

    print()
    for failure in failures:
        print(f"FAIL: {failure}")
    if not failures:
        print(f"PASS: {len(files)} tracks, all at least {MIN_SECONDS:.0f} s and pairwise distinct")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
