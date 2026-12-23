import type { AudioTrack } from "@/domain/types";
import { BUNDLED_TRACKS, FIRST_BUNDLED_TRACK } from "@/audio/bundledTracks";

/** Native bundled MP3 for each lo-fi track. Tests import the catalog without these assets. */
export const BUNDLED_TRACK_SOURCES: Record<string, number> = {
  "midnight-study": require("../../assets/audio/lofi-midnight-study.mp3"),
  "rainy-kyoto": require("../../assets/audio/lofi-rainy-kyoto.mp3"),
  "starlight-drift": require("../../assets/audio/lofi-starlight-drift.mp3"),
  "sunday-espresso": require("../../assets/audio/lofi-sunday-espresso.mp3"),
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
    defaultVolume: 0.65,
    loop: true,
  },
  {
    id: "rain",
    label: "Rain",
    source: require("../../assets/audio/rain.mp3"),
    defaultVolume: 0.75,
    loop: true,
  },
  {
    id: "fireplace",
    label: "Fireplace",
    source: require("../../assets/audio/fireplace.mp3"),
    defaultVolume: 0.4,
    loop: true,
  },
  {
    id: "vinyl",
    label: "Vinyl Crackle",
    source: require("../../assets/audio/vinyl.mp3"),
    defaultVolume: 0.35,
    loop: true,
  },
  {
    id: "cafe",
    label: "Café",
    source: require("../../assets/audio/cafe.mp3"),
    defaultVolume: 0.15,
    loop: true,
  },
];

export const CHIME_SOURCE = require("../../assets/audio/chime.mp3");
