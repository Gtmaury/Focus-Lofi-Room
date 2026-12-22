export interface Track {
  id: string;
  title: string;
  artist: string;
  durationSec: number;
  url: string; // absolute https:// URL (R2 / Supabase Storage) or bundled asset URI
  mood?: "rainy" | "fireplace" | "night-city" | "chill";
  tier?: "free" | "pro"; // reserved for future Pro tier; all playable in MVP
}

export interface TrackManifest {
  version: number;
  updatedAt: string; // ISO-8601
  tracks: Track[];
}

export type MusicPlaybackStatus =
  | "idle"
  | "loading"
  | "playing"
  | "paused"
  | "fallback" // using built-in Web Audio synth loop
  | "error";

export interface MusicPlayerState {
  status: MusicPlaybackStatus;
  currentTrackId: string | null;
  queue: string[]; // ordered or shuffled track IDs
  shuffle: boolean;
  volume: number; // 0..1, bound to existing "Lofi Loop" slider
  muted: boolean; // bound to Master Mute
  source?: "stream" | "bundled" | "synth"; // which audio source is currently driving the music
}
