import { DEFAULT_TRACK_VOLUMES } from "@/domain/mixer";
import type { AudioTrack } from "@/domain/types";
import { BUNDLED_TRACKS, FIRST_BUNDLED_TRACK } from "@/audio/bundledTracks";

/** Native bundled MP3 for each lo-fi track. Tests import the catalog without these assets. */
export const BUNDLED_TRACK_SOURCES: Record<string, number> = {
  "warm-fuzz": require("../../assets/audio/lofi-warm-fuzz.mp3"),
  "projector-screen": require("../../assets/audio/lofi-projector-screen.mp3"),
  "wave-maker": require("../../assets/audio/lofi-wave-maker.mp3"),
  "a-little-shade": require("../../assets/audio/lofi-a-little-shade.mp3"),
  "still-life": require("../../assets/audio/lofi-still-life.mp3"),
  "bubbles": require("../../assets/audio/lofi-bubbles.mp3"),
  "one-night-in-france": require("../../assets/audio/lofi-one-night-in-france.mp3"),
  "tokyo-sunset": require("../../assets/audio/lofi-tokyo-sunset.mp3"),
  "snow-drift": require("../../assets/audio/lofi-snow-drift.mp3"),
};

export function bundledSourceFor(id: string): number | null {
  return BUNDLED_TRACK_SOURCES[id] ?? null;
}

/**
 * Declarative ambient registry.
 * To add or replace a loop: drop a file in assets/audio/ and update the matching entry.
 * The lofi channel is driven by the bundled track catalog.
 */
export const AudioTrackManifest: AudioTrack[] = [
  {
    id: "lofi",
    label: "Music",
    source: BUNDLED_TRACK_SOURCES[FIRST_BUNDLED_TRACK.id] ?? BUNDLED_TRACK_SOURCES[BUNDLED_TRACKS[0].id],
    defaultVolume: DEFAULT_TRACK_VOLUMES.lofi,
    loop: true,
  },
  {
    id: "rain",
    label: "Rain",
    source: require("../../assets/audio/rain.mp3"),
    defaultVolume: DEFAULT_TRACK_VOLUMES.rain,
    loop: true,
  },
  {
    id: "fireplace",
    label: "Fireplace",
    source: require("../../assets/audio/fireplace.mp3"),
    defaultVolume: DEFAULT_TRACK_VOLUMES.fireplace,
    loop: true,
  },
  {
    id: "vinyl",
    label: "Vinyl Crackle",
    source: require("../../assets/audio/vinyl.mp3"),
    defaultVolume: DEFAULT_TRACK_VOLUMES.vinyl,
    loop: true,
  },
  {
    id: "cafe",
    label: "Café",
    source: require("../../assets/audio/cafe.mp3"),
    defaultVolume: DEFAULT_TRACK_VOLUMES.cafe,
    loop: true,
  },
];

export const CHIME_SOURCE = require("../../assets/audio/chime.mp3");
