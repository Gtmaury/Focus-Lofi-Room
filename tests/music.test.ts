import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { BUNDLED_TRACKS, bundledTrackById } from "../src/audio/bundledTracks";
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

describe("bundled lo-fi catalog", () => {
  it("ships nine titled tracks of at least a minute with web URLs, the first four unchanged", () => {
    expect(BUNDLED_TRACKS.map((track) => track.title)).toEqual([
      "Warm Fuzz",
      "Projector Screen",
      "Wave Maker",
      "A Little Shade",
      "Still Life",
      "Bubbles",
      "One Night in France",
      "Tokyo Sunset",
      "Snow Drift",
    ]);
    for (const track of BUNDLED_TRACKS) {
      expect(track.artist).toBe("Focus Lofi");
      expect(track.url).toBe(`/audio/lofi-${track.id}.mp3`);
      expect(track.durationSec).toBeGreaterThanOrEqual(60);
    }
  });

  it("resolves tracks by id and never reports the synth placeholder title", () => {
    expect(bundledTrackById("projector-screen")?.title).toBe("Projector Screen");
    expect(bundledTrackById("missing")).toBeNull();
    for (const track of BUNDLED_TRACKS) {
      expect(track.title).not.toBe("Built-in synth");
    }
  });
});

describe("bundled audio files", () => {
  it("bundles the same bytes for Android and web and lists them in tracks.json", () => {
    const listed = JSON.parse(readFileSync("assets/audio/tracks.json", "utf8")) as { tracks: unknown[] };
    expect(listed.tracks).toEqual(BUNDLED_TRACKS);
    for (const track of BUNDLED_TRACKS) {
      const file = `lofi-${track.id}.mp3`;
      expect(existsSync(`assets/audio/${file}`)).toBe(true);
      expect(readFileSync(`public/audio/${file}`).equals(readFileSync(`assets/audio/${file}`))).toBe(true);
      expect(readFileSync("src/audio/AudioTrackManifest.ts", "utf8")).toContain(`require("../../assets/audio/${file}")`);
      expect(readFileSync("docs/audio-licenses.md", "utf8")).toContain(file);
    }
  });

  it("registers native sources in catalog order", () => {
    const manifest = readFileSync("src/audio/AudioTrackManifest.ts", "utf8");
    const registered = [...manifest.matchAll(/require\("..\/..\/assets\/audio\/lofi-(.+?)\.mp3"\)/g)].map((match) => match[1]);
    expect(registered).toEqual(BUNDLED_TRACKS.map((track) => track.id));
  });
});

describe("bundled queue navigation", () => {
  const ids = BUNDLED_TRACKS.map((track) => track.id);

  it("moves to the next and previous bundled track and wraps", () => {
    expect(nextQueueId(ids, "warm-fuzz")).toBe("projector-screen");
    expect(previousQueueId(ids, "warm-fuzz")).toBe("snow-drift");
    expect(nextQueueId(ids, "snow-drift")).toBe("warm-fuzz");
    expect(nextPlayableId(ids, "projector-screen", [])).toBe("wave-maker");
  });

  it("switches directly to a selected track", () => {
    const selected = bundledTrackById("a-little-shade");
    expect(selected?.id).toBe(ids[3]);
    expect(playableTracks(validateManifest({ version: 1, updatedAt: "x", tracks: BUNDLED_TRACKS }))).toHaveLength(9);
  });

  it("keeps shuffle from repeating the current track", () => {
    const queue = buildQueue(ids, true, "wave-maker", () => 0);
    expect(queue).toHaveLength(9);
    expect(queue[0]).not.toBe("wave-maker");
    expect([...queue].sort()).toEqual([...ids].sort());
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
