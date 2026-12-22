import type { Track, TrackManifest } from "@/types/audio";

const MOODS = new Set(["rainy", "fireplace", "night-city", "chill"]);
const TIERS = new Set(["free", "pro"]);

export const EMPTY_MANIFEST: TrackManifest = {
  version: 0,
  updatedAt: "1970-01-01T00:00:00.000Z",
  tracks: [],
};

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function validateTrack(raw: unknown): Track | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Partial<Track>;
  if (!isNonEmptyString(value.id) || !isNonEmptyString(value.title) || !isNonEmptyString(value.artist)) {
    return null;
  }
  if (typeof value.durationSec !== "number" || !Number.isFinite(value.durationSec) || value.durationSec < 0) {
    return null;
  }
  if (typeof value.url !== "string") return null;
  const track: Track = {
    id: value.id.trim(),
    title: value.title.trim(),
    artist: value.artist.trim(),
    durationSec: value.durationSec,
    url: value.url.trim(),
  };
  if (value.mood && MOODS.has(value.mood)) track.mood = value.mood;
  if (value.tier && TIERS.has(value.tier)) track.tier = value.tier;
  return track;
}

export function validateManifest(raw: unknown): TrackManifest {
  if (!raw || typeof raw !== "object") return { ...EMPTY_MANIFEST, tracks: [] };
  const value = raw as Partial<TrackManifest>;
  const version = typeof value.version === "number" && Number.isFinite(value.version) ? value.version : 0;
  const updatedAt = isNonEmptyString(value.updatedAt) ? value.updatedAt : EMPTY_MANIFEST.updatedAt;
  const tracks = Array.isArray(value.tracks)
    ? value.tracks.map(validateTrack).filter((track): track is Track => track !== null)
    : [];
  const seen = new Set<string>();
  return {
    version,
    updatedAt,
    tracks: tracks.filter((track) => {
      if (seen.has(track.id)) return false;
      seen.add(track.id);
      return true;
    }),
  };
}

export function manifestChanged(current: TrackManifest, next: TrackManifest): boolean {
  return current.version !== next.version || current.updatedAt !== next.updatedAt;
}

export function isPlayableUrl(url: string): boolean {
  if (!url) return false;
  return /^(https?:\/\/|\/|file:|asset:|blob:)/i.test(url) || url.startsWith("./");
}

export function playableTracks(manifest: TrackManifest, failedIds: Iterable<string> = []): Track[] {
  const failed = new Set(failedIds);
  return manifest.tracks.filter((track) => isPlayableUrl(track.url) && !failed.has(track.id));
}
