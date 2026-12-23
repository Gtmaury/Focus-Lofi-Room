import type { Track } from "@/types/audio";

export type BundledTrack = Track;

/**
 * The bundled lo-fi tracks. `url` is the web path served from public/audio; native resolves the
 * same id to a bundled MP3 in AudioTrackManifest.ts. Sources and licenses: docs/audio-licenses.md.
 */
export const BUNDLED_TRACKS: BundledTrack[] = [
  { id: "warm-fuzz", title: "Warm Fuzz", artist: "Focus Lofi", durationSec: 114, url: "/audio/lofi-warm-fuzz.mp3", mood: "chill", tier: "free" },
  { id: "projector-screen", title: "Projector Screen", artist: "Focus Lofi", durationSec: 113, url: "/audio/lofi-projector-screen.mp3", mood: "chill", tier: "free" },
  { id: "wave-maker", title: "Wave Maker", artist: "Focus Lofi", durationSec: 112, url: "/audio/lofi-wave-maker.mp3", mood: "night-city", tier: "free" },
  { id: "a-little-shade", title: "A Little Shade", artist: "Focus Lofi", durationSec: 112, url: "/audio/lofi-a-little-shade.mp3", mood: "rainy", tier: "free" },
];

export function bundledTrackById(id: string | null | undefined): BundledTrack | null {
  return BUNDLED_TRACKS.find((track) => track.id === id) ?? null;
}

export const FIRST_BUNDLED_TRACK = BUNDLED_TRACKS[0];
