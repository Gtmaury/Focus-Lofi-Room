import { describe, expect, it } from "vitest";

import { buildQueue, nextPlayableId, nextQueueId, previousQueueId } from "../src/audio/musicQueue";
import { createMusicPlayerState, fallbackState, musicOutputVolume } from "../src/audio/musicState";
import { manifestChanged, playableTracks, validateManifest } from "../src/audio/trackManifest";

const valid = {
  version: 2,
  updatedAt: "2026-12-22T12:00:00.000Z",
  tracks: [
    { id: "a", title: "A", artist: "One", durationSec: 120, url: "https://cdn.example/a.mp3" },
    { id: "b", title: "B", artist: "Two", durationSec: 90, url: "https://cdn.example/b.mp3", mood: "rainy" },
    { id: "bad", title: "", artist: "Nope", durationSec: 10, url: "https://cdn.example/bad.mp3" },
    { id: "c", title: "C", artist: "Three", durationSec: 80, url: "" },
  ],
};

describe("track manifest validation", () => {
  it("keeps valid tracks and skips malformed entries", () => {
    const manifest = validateManifest(valid);
    expect(manifest.version).toBe(2);
    expect(manifest.tracks.map((track) => track.id)).toEqual(["a", "b", "c"]);
    expect(playableTracks(manifest).map((track) => track.id)).toEqual(["a", "b"]);
  });

  it("detects remote refresh by version or updatedAt", () => {
    const current = validateManifest(valid);
    expect(manifestChanged(current, { ...current, version: 3 })).toBe(true);
    expect(manifestChanged(current, { ...current, updatedAt: "2026-12-23T00:00:00.000Z" })).toBe(true);
    expect(manifestChanged(current, current)).toBe(false);
  });
});

describe("shuffle queue", () => {
  it("does not immediately repeat the current track and wraps prev/next", () => {
    const queue = buildQueue(["a", "b", "c"], true, "a", () => 0);
    expect(queue[0]).not.toBe("a");
    expect(nextQueueId(["a", "b", "c"], "c")).toBe("a");
    expect(previousQueueId(["a", "b", "c"], "a")).toBe("c");
  });

  it("auto-skips failed tracks and falls back when none remain", () => {
    expect(nextPlayableId(["a", "b", "c"], "a", ["b"])).toBe("c");
    expect(nextPlayableId(["a", "b"], "a", ["a", "b"])).toBeNull();
    expect(fallbackState(createMusicPlayerState({ status: "playing", currentTrackId: "a" })).status).toBe("fallback");
  });
});

describe("music volume and mute", () => {
  it("keeps music volume independent until master mute", () => {
    expect(musicOutputVolume({ volume: 0.6, muted: false }, true)).toBe(0.6);
    expect(musicOutputVolume({ volume: 0.6, muted: true }, true)).toBe(0);
    expect(musicOutputVolume({ volume: 0.6, muted: false }, false)).toBe(0);
  });
});
