import { describe, expect, it } from "vitest";

import { BUNDLED_TRACKS, bundledTrackById } from "../src/audio/bundledTracks";
import { buildQueue, nextPlayableId, nextQueueId, previousQueueId } from "../src/audio/musicQueue";
import { createMusicPlayerState, fallbackState, musicOutputVolume } from "../src/audio/musicState";
import { isPlaybackPaused, nextStatusAfterPause, nextStatusAfterPlay } from "../src/audio/playbackPlan";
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

describe("bundled lo-fi catalog", () => {
  it("ships four real titled tracks with bundled sources and web URLs", () => {
    expect(BUNDLED_TRACKS.map((track) => track.title)).toEqual([
      "Midnight Study",
      "Rainy Kyoto",
      "Starlight Drift",
      "Sunday Espresso",
    ]);
    for (const track of BUNDLED_TRACKS) {
      expect(track.artist).toBe("Focus Lofi");
      expect(track.url).toBe(`/audio/lofi-${track.id}.mp3`);
      expect(track.durationSec).toBeGreaterThanOrEqual(30);
    }
  });

  it("resolves tracks by id and never reports the synth placeholder title", () => {
    expect(bundledTrackById("rainy-kyoto")?.title).toBe("Rainy Kyoto");
    expect(bundledTrackById("missing")).toBeNull();
    for (const track of BUNDLED_TRACKS) {
      expect(track.title).not.toBe("Built-in synth");
    }
  });
});

describe("bundled queue navigation", () => {
  const ids = BUNDLED_TRACKS.map((track) => track.id);

  it("moves to the next and previous bundled track and wraps", () => {
    expect(nextQueueId(ids, "midnight-study")).toBe("rainy-kyoto");
    expect(previousQueueId(ids, "midnight-study")).toBe("sunday-espresso");
    expect(nextPlayableId(ids, "rainy-kyoto", [])).toBe("starlight-drift");
  });

  it("switches directly to a selected track", () => {
    const selected = bundledTrackById("sunday-espresso");
    expect(selected?.id).toBe(ids[3]);
    expect(playableTracks(validateManifest({ version: 1, updatedAt: "x", tracks: BUNDLED_TRACKS }))).toHaveLength(4);
  });

  it("keeps shuffle from repeating the current track", () => {
    const queue = buildQueue(ids, true, "starlight-drift", () => 0);
    expect(queue).toHaveLength(4);
    expect(queue[0]).not.toBe("starlight-drift");
    expect([...queue].sort()).toEqual([...ids].sort());
  });
});

describe("pause stays paused", () => {
  it("treats a paused player as paused even while the channel is enabled", () => {
    expect(isPlaybackPaused("paused")).toBe(true);
    expect(isPlaybackPaused("playing")).toBe(false);
    expect(nextStatusAfterPause()).toBe("paused");
    expect(nextStatusAfterPlay()).toBe("playing");
  });

  it("does not let a status change restart playback", () => {
    const state = createMusicPlayerState({ status: "paused", currentTrackId: "midnight-study" });
    expect(state.status).toBe("paused");
    expect(isPlaybackPaused(state.status)).toBe(true);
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
