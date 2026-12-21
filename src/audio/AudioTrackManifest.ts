import type { AudioTrack } from "@/domain/types";

/**
 * Declarative audio registry.
 * To add or replace a loop: drop a file in assets/audio/ and update the matching entry.
 */
export const AudioTrackManifest: AudioTrack[] = [
  {
    id: "lofi",
    label: "Lofi Loop",
    source: require("../../assets/audio/lofi.mp3"),
    defaultVolume: 0.55,
    loop: true,
  },
  {
    id: "rain",
    label: "Rain",
    source: require("../../assets/audio/rain.mp3"),
    defaultVolume: 0.45,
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
    id: "keyboard",
    label: "Mechanical Keyboard",
    source: require("../../assets/audio/keyboard.mp3"),
    defaultVolume: 0.35,
    loop: true,
  },
];

export const CHIME_SOURCE = require("../../assets/audio/chime.mp3");
