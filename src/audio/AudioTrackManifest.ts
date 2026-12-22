import type { AudioTrack } from "@/domain/types";

/**
 * Declarative audio registry.
 * To add or replace a loop: drop a file in assets/audio/ and update the matching entry.
 */
export const AudioTrackManifest: AudioTrack[] = [
  {
    id: "lofi",
    label: "Music",
    source: require("../../assets/audio/lofi.mp3"),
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

/** Bundled lofi loop, used on native when the manifest has no playable stream. */
export const LOFI_SOURCE = AudioTrackManifest.find((track) => track.id === "lofi")!.source;
