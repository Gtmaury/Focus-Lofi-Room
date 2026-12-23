# Audio sources and licenses

## Music

All nine tracks are by [HoliznaCC0](https://freemusicarchive.org/music/holiznacc0/), downloaded from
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
| `lofi-still-life.mp3` | Still Life | [Still Life](https://freemusicarchive.org/music/holiznacc0/public-domain-lofi/still-life-lofi-chill-nostalgic/) | 76 BPM |
| `lofi-bubbles.mp3` | Bubbles | [Bubbles](https://freemusicarchive.org/music/holiznacc0/public-domain-lofi/bubbles-lofi-bright-relaxed/) | 129 BPM |
| `lofi-one-night-in-france.mp3` | One Night in France | [One Night In France](https://freemusicarchive.org/music/holiznacc0/public-domain-lofi/one-night-in-france-lofi-nostalgic-chill/) | 85 BPM |
| `lofi-tokyo-sunset.mp3` | Tokyo Sunset | [Tokyo Sunset](https://freemusicarchive.org/music/holiznacc0/public-domain-lofi/tokyo-sunset-lofi-peaceful-soft/) | 63 BPM |
| `lofi-snow-drift.mp3` | Snow Drift | [Snow Drift](https://freemusicarchive.org/music/holiznacc0/winter-lofi/snow-drift/) | 84 BPM |

Edits to the first four files: the first 112 to 114 seconds, loudness normalized to -16 LUFS, a
6 second fade out, re-encoded as 96 kbps MP3, metadata removed. The other five are the first 92
seconds with the same loudness and fade, encoded as 64 kbps stereo MP3 to keep the Android APK
under 48 MiB. The same files are in `assets/audio/` (Android) and `public/audio/` (web).

Check the tracks and ambient loops with `python3 scripts/check-audio-tracks.py` (needs ffmpeg and
numpy).

## Ambient loops

All four are field recordings from [Freesound](https://freesound.org/), released under
[CC0 1.0 (public domain)](https://creativecommons.org/publicdomain/zero/1.0/). The license was
checked on each sound page on 2026-12-23.

| Bundled file | Recording | Author | Used from |
| --- | --- | --- | --- |
| `rain.mp3` | [Rain Loop 1](https://freesound.org/people/richwise/sounds/584945/) | richwise | 39 s |
| `fireplace.mp3` | [Fireplace woodstove with the lid open](https://freesound.org/people/HullMusic/sounds/718202/) | HullMusic | 1 s |
| `vinyl.mp3` | [Vinyl Crackle 1.wav](https://freesound.org/people/scottyhigh20/sounds/493122/) | scottyhigh20 | 0.5 s |
| `cafe.mp3` | [Ambience Coffee](https://freesound.org/people/Matias44/sounds/689957/) | Matias44 | 131.25 s |

Edits to each: Freesound's high-quality MP3 preview, 40 Hz to 14 kHz band-pass, a 24 second loop
whose end crossfades into its start (2 seconds, equal power), gain to about -19 LUFS with a soft
limiter, encoded as 96 kbps stereo MP3. `scripts/generate-audio-assets.py` rebuilds these four and
the five 64 kbps tracks from their sources.

## Timer chime

`chime.mp3` is a three-note tone synthesized by code in this repository. It contains no
third-party recording.
