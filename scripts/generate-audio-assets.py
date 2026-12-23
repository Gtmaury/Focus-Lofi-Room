#!/usr/bin/env python3
"""Synthesize the bundled lo-fi tracks and ambient loops.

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

NOTE_OFFSETS = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def midi(name: str) -> int:
    letter = name[0].upper()
    idx = 1
    semis = NOTE_OFFSETS[letter]
    if len(name) > 1 and name[1] in "#b":
        semis += 1 if name[1] == "#" else -1
        idx = 2
    octave = int(name[idx:])
    return 12 * (octave + 1) + semis


def hz(note: str | int) -> float:
    value = midi(note) if isinstance(note, str) else note
    return 440.0 * 2 ** ((value - 69) / 12)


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


def rhodes(freq: float, dur: float, amp: float, tau: float = 1.5, trem: float = 4.6, rng=None) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    attack = np.minimum(1.0, t / 0.008)
    partials = ((1.0, 1.0, 1.0), (2.0, 0.30, 0.62), (3.01, 0.13, 0.44), (4.02, 0.06, 0.30), (5.4, 0.025, 0.2))
    out = np.zeros(n)
    for mult, pamp, pdecay in partials:
        detune = 1 + (rng.uniform(-0.0007, 0.0007) if rng is not None else 0.0)
        out += pamp * np.exp(-t / (tau * pdecay)) * np.sin(2 * math.pi * freq * mult * detune * t + 0.4 * mult)
    tremolo = 1 - 0.07 * (0.5 + 0.5 * np.sin(2 * math.pi * trem * t))
    return amp * attack * np.exp(-t / (tau * 2.2)) * out * tremolo


def pad(freq: float, dur: float, amp: float) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    attack = np.minimum(1.0, t / 0.35)
    release = np.minimum(1.0, np.maximum(0.0, (dur - t) / 0.4))
    body = np.sin(2 * math.pi * freq * t) + 0.35 * np.sin(2 * math.pi * freq * 1.004 * t)
    body += 0.18 * np.sin(2 * math.pi * freq * 2.0 * t)
    return amp * attack * release * body


def bass(freq: float, dur: float, amp: float, tau: float = 0.9) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    attack = np.minimum(1.0, t / 0.012)
    env = attack * np.exp(-t / tau)
    body = np.sin(2 * math.pi * freq * t) + 0.16 * np.sin(4 * math.pi * freq * t)
    return amp * env * body


def kick(amp: float = 0.55, dur: float = 0.4) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    sweep = 108 * np.exp(-t / 0.045) + 46
    phase = 2 * math.pi * np.cumsum(sweep) / SR
    return amp * np.exp(-t / 0.15) * np.sin(phase)


def snare(amp: float = 0.24, dur: float = 0.22, rng=None) -> np.ndarray:
    rng = rng or np.random.default_rng(7)
    n = int(dur * SR)
    t = np.arange(n) / SR
    noise = rng.standard_normal(n)
    body = lowpass(noise, 2400) - lowpass(noise, 500)
    tone = np.sin(2 * math.pi * 185 * t)
    return amp * np.exp(-t / 0.075) * (0.7 * body + 0.3 * tone)


def hat(amp: float = 0.1, dur: float = 0.09, rng=None) -> np.ndarray:
    rng = rng or np.random.default_rng(11)
    n = int(dur * SR)
    t = np.arange(n) / SR
    noise = highpass(rng.standard_normal(n), 6500)
    return amp * np.exp(-t / 0.022) * noise


def rimshot(amp: float = 0.16, dur: float = 0.12, rng=None) -> np.ndarray:
    rng = rng or np.random.default_rng(13)
    n = int(dur * SR)
    t = np.arange(n) / SR
    click = highpass(rng.standard_normal(n), 1800)
    return amp * np.exp(-t / 0.028) * (click + 0.4 * np.sin(2 * math.pi * 320 * t))


def render_track(cfg: dict) -> np.ndarray:
    bpm = cfg["bpm"]
    beat = 60.0 / bpm
    bar = beat * 4
    bars = cfg["bars"]
    length = int(round(bars * bar * SR))
    buf = np.zeros(length)
    rng = np.random.default_rng(cfg["seed"])

    for bar_index in range(bars):
        bar_start = int(round(bar_index * bar * SR))
        chord = cfg["chords"][bar_index % len(cfg["chords"])]
        # Rolled Rhodes voicing: each note enters a few ms after the previous one.
        for voice_index, note in enumerate(chord):
            offset = bar_start + int(voice_index * 0.022 * SR)
            add_wrapped(buf, rhodes(hz(note), bar * 1.15, cfg["chord_amp"], tau=cfg["tau"], rng=rng), offset)

        if cfg.get("pad"):
            for note in chord:
                add_wrapped(buf, pad(hz(note), bar, cfg["pad_amp"]), bar_start)

        root = cfg["roots"][bar_index % len(cfg["roots"])]
        add_wrapped(buf, bass(hz(root), beat * 1.8, cfg["bass_amp"]), bar_start)
        if cfg.get("walking_bass"):
            add_wrapped(buf, bass(hz(cfg["walking_bass"][bar_index % len(cfg["walking_bass"])]), beat * 1.2, cfg["bass_amp"] * 0.7), bar_start + int(beat * 2 * SR))

        # Boom-bap kit with a light swing on the off-beat hats.
        add_wrapped(buf, kick(cfg["kick_amp"]), bar_start)
        add_wrapped(buf, kick(cfg["kick_amp"] * 0.8), bar_start + int(beat * 2.5 * SR))
        add_wrapped(buf, (rimshot if cfg.get("rim") else snare)(cfg["snare_amp"], rng=rng), bar_start + int(beat * 2 * SR))
        for step in range(8):
            swing = 0.06 if step % 2 else 0.0
            add_wrapped(buf, hat(cfg["hat_amp"], rng=rng), bar_start + int((step * beat * 0.5 + swing) * SR))

        melody = cfg.get("melody", [])
        if melody:
            for beat_index, note in enumerate(melody[bar_index % len(melody)]):
                if note is None:
                    continue
                start = bar_start + int((beat_index + 0.5) * beat * SR)
                add_wrapped(buf, rhodes(hz(note), beat * 1.4, cfg["melody_amp"], tau=0.9, trem=5.2, rng=rng), start)

    mixed = lowpass(buf, cfg.get("cutoff", 3200), order=2)
    stereo = np.stack([mixed, np.roll(mixed, 37)], axis=1)
    return normalize(stereo, 0.88)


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


TRACKS = [
    {
        "file": "lofi-midnight-study.mp3",
        "bpm": 72,
        "bars": 12,
        "seed": 21,
        "chords": [["D3", "F3", "A3", "C4", "E4"], ["G2", "B2", "F3", "A3", "E4"], ["C3", "E3", "G3", "B3", "D4"], ["A2", "C#3", "G3", "E4", "A4"]],
        "roots": ["D2", "G2", "C2", "A2"],
        "chord_amp": 0.16,
        "tau": 1.7,
        "bass_amp": 0.30,
        "kick_amp": 0.50,
        "snare_amp": 0.20,
        "hat_amp": 0.075,
        "cutoff": 3200,
    },
    {
        "file": "lofi-rainy-kyoto.mp3",
        "bpm": 68,
        "bars": 12,
        "seed": 34,
        "chords": [["F3", "A3", "C4", "E4"], ["E3", "G3", "B3", "D4"], ["D3", "F3", "A3", "C4", "E4"], ["C3", "E3", "G3", "B3"]],
        "roots": ["F2", "E2", "D2", "C2"],
        "chord_amp": 0.15,
        "tau": 1.6,
        "bass_amp": 0.28,
        "kick_amp": 0.44,
        "snare_amp": 0.17,
        "hat_amp": 0.06,
        "cutoff": 3000,
        "melody": [["A4", None, "C5", None], ["G4", None, "E4", None], ["F4", None, "A4", None], ["E4", None, "D4", None]],
        "melody_amp": 0.12,
    },
    {
        "file": "lofi-starlight-drift.mp3",
        "bpm": 76,
        "bars": 12,
        "seed": 55,
        "chords": [["Bb2", "D3", "F3", "A3"], ["A2", "C3", "E3", "G3"], ["G2", "Bb2", "D3", "F3", "A3"], ["C3", "E3", "G3", "Bb3"]],
        "roots": ["Bb1", "A1", "G1", "C2"],
        "chord_amp": 0.14,
        "pad_amp": 0.07,
        "tau": 1.9,
        "bass_amp": 0.27,
        "kick_amp": 0.42,
        "snare_amp": 0.15,
        "hat_amp": 0.055,
        "cutoff": 3400,
        "rim": True,
        "pad": True,
    },
    {
        "file": "lofi-sunday-espresso.mp3",
        "bpm": 74,
        "bars": 12,
        "seed": 78,
        "chords": [["Eb3", "G3", "Bb3", "D4"], ["C3", "Eb3", "G3", "Bb3"], ["F3", "Ab3", "C4", "Eb4"], ["Bb2", "D3", "F3", "Ab3"]],
        "roots": ["Eb2", "C2", "F2", "Bb1"],
        "walking_bass": ["G2", "Bb2", "Ab2", "D2"],
        "chord_amp": 0.16,
        "tau": 1.5,
        "bass_amp": 0.29,
        "kick_amp": 0.46,
        "snare_amp": 0.19,
        "hat_amp": 0.07,
        "cutoff": 3200,
    },
]

AMBIENTS = [
    ("rain.mp3", "rain", 26.0, 101),
    ("fireplace.mp3", "fireplace", 28.0, 202),
    ("vinyl.mp3", "vinyl", 24.0, 303),
    ("cafe.mp3", "cafe", 27.0, 404),
]


def main() -> None:
    for cfg in TRACKS:
        write_mp3(render_track(cfg), os.path.join(OUT_DIR, cfg["file"]), "112k")
    for filename, kind, seconds, seed in AMBIENTS:
        write_mp3(ambient_loop(kind, seconds, seed), os.path.join(OUT_DIR, filename), "96k")


if __name__ == "__main__":
    main()
