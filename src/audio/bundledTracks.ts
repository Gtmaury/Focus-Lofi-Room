import type { Track } from "@/types/audio";

export type BundledTrack = Track;

/**
 * The four bundled lo-fi tracks. `url` is the web path served from public/audio;
 * native resolves the same id to a bundled MP3 in src/audio/bundledSources.ts.
 * Regenerate the audio with `python3 scripts/generate-audio-assets.py`.
 */
export const BUNDLED_TRACKS: BundledTrack[] = [
  { id: "midnight-study", title: "Midnight Study", artist: "Focus Lofi", durationSec: 40, url: "/audio/lofi-midnight-study.mp3", mood: "chill", tier: "free" },
  { id: "rainy-kyoto", title: "Rainy Kyoto", artist: "Focus Lofi", durationSec: 42, url: "/audio/lofi-rainy-kyoto.mp3", mood: "rainy", tier: "free" },
  { id: "starlight-drift", title: "Starlight Drift", artist: "Focus Lofi", durationSec: 38, url: "/audio/lofi-starlight-drift.mp3", mood: "night-city", tier: "free" },
  { id: "sunday-espresso", title: "Sunday Espresso", artist: "Focus Lofi", durationSec: 39, url: "/audio/lofi-sunday-espresso.mp3", mood: "chill", tier: "free" },
];

export function bundledTrackById(id: string | null | undefined): BundledTrack | null {
  return BUNDLED_TRACKS.find((track) => track.id === id) ?? null;
}

export const FIRST_BUNDLED_TRACK = BUNDLED_TRACKS[0];
