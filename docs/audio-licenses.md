# Audio sources and licenses

## Music

All four tracks are by [HoliznaCC0](https://freemusicarchive.org/music/holiznacc0/), downloaded from
Free Music Archive and released under
[CC0 1.0 (public domain)](https://creativecommons.org/publicdomain/zero/1.0/). CC0 needs no
attribution and allows editing and redistribution. The license was checked on each track page on
2026-12-23.

The app shows the artist as "Focus Lofi" and drops the genre tags from the titles.

| Bundled file | Title in the app | Original track | Tempo (measured) |
| --- | --- | --- | --- |
| `lofi-warm-fuzz.mp3` | Warm Fuzz | [Warm Fuzz](https://freemusicarchive.org/music/holiznacc0/public-domain-lofi/warm-fuzz-lofi-retro/) | 63 BPM |
| `lofi-projector-screen.mp3` | Projector Screen | [Projector Screen](https://freemusicarchive.org/music/holiznacc0/public-domain-lofi/projector-screen-lofi-happy-mp3/) | 70 BPM |
| `lofi-wave-maker.mp3` | Wave Maker | [Wave Maker](https://freemusicarchive.org/music/holiznacc0/public-domain-lofi/wave-maker-lofi-dreamy-retro/) | 90 BPM |
| `lofi-a-little-shade.mp3` | A Little Shade | [A Little Shade](https://freemusicarchive.org/music/holiznacc0/lo-fi-and-chill/a-little-shade/) | 86 BPM |

Edits to each file: the first 112 to 114 seconds, loudness normalized to -16 LUFS, a 6 second fade
out, re-encoded as 96 kbps MP3, metadata removed. The same files are in `assets/audio/` (Android)
and `public/audio/` (web).

Check duration and distinctness with `python3 scripts/check-audio-tracks.py` (needs ffmpeg and numpy).

## Ambient loops and timer chime

`rain.mp3`, `fireplace.mp3`, `vinyl.mp3` and `cafe.mp3` are synthesized by
`scripts/generate-audio-assets.py`. `chime.mp3` is a three-note tone synthesized by code in this
repository. None of them contain third-party recordings.
