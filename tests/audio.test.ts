import { describe, expect, it, vi } from "vitest";

import { createDefaultMixerState, setMasterMuted, setTrackEnabled, setTrackVolume } from "../src/domain/mixer";
import type { AudioTrack, MixerState } from "../src/domain/types";
import { planMixerLayers, resolveMusicSource, safeSeekTo } from "../src/audio/playbackPlan";

const tracks: AudioTrack[] = [
  { id: "lofi", label: "Music", source: "lofi.mp3", defaultVolume: 0.65, loop: true },
  { id: "rain", label: "Rain", source: "rain.mp3", defaultVolume: 0.75, loop: true },
  { id: "fireplace", label: "Fireplace", source: "fireplace.mp3", defaultVolume: 0.4, loop: true },
  { id: "vinyl", label: "Vinyl Crackle", source: "vinyl.mp3", defaultVolume: 0.35, loop: true },
  { id: "cafe", label: "Café", source: "cafe.mp3", defaultVolume: 0.15, loop: true },
];

describe("native lofi fallback", () => {
  it("streams when the manifest has a playable URL", () => {
    expect(resolveMusicSource("native", 1)).toBe("stream");
    expect(resolveMusicSource("web", 4)).toBe("stream");
  });

  it("loops the bundled lofi.mp3 on native when no remote URL is playable", () => {
    expect(resolveMusicSource("native", 0)).toBe("bundled");
  });

  it("keeps the Web Audio synth on web when no remote URL is playable", () => {
    expect(resolveMusicSource("web", 0)).toBe("synth");
  });
});

describe("mixer layer planning", () => {
  function enabledMixer(): MixerState {
    let mixer = createDefaultMixerState(tracks);
    for (const id of ["rain", "fireplace", "vinyl", "cafe"] as const) {
      mixer = setTrackEnabled(mixer, id, true);
    }
    return mixer;
  }

  it("reports the saved layer volumes that must be re-applied once players exist", () => {
    const mixer = setTrackVolume(enabledMixer(), "rain", 0.25);
    const plan = planMixerLayers(mixer, () => true);
    expect(plan.map((layer) => layer.id)).toEqual(["rain", "fireplace", "vinyl", "cafe"]);
    expect(plan.find((layer) => layer.id === "rain")).toMatchObject({ volume: 0.25, shouldPlay: true, missing: false });
  });

  it("flags layers whose player has not mounted yet, then resolves once ready", () => {
    const mixer = enabledMixer();
    const before = planMixerLayers(mixer, () => false);
    expect(before.every((layer) => layer.missing)).toBe(true);
    const after = planMixerLayers(mixer, () => true);
    expect(after.every((layer) => !layer.missing && layer.shouldPlay)).toBe(true);
  });

  it("pauses every layer on master mute and keeps the configured volume", () => {
    const muted = setMasterMuted(enabledMixer(), true);
    const plan = planMixerLayers(muted, () => true);
    expect(plan.every((layer) => layer.volume === 0 && !layer.shouldPlay)).toBe(true);
    expect(plan.find((layer) => layer.id === "rain")?.volume).toBe(0);
  });
});

describe("chime seek resilience", () => {
  it("still allows playback when seekTo(0) rejects on an unstarted player", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const player = {
      seekTo: vi.fn().mockRejectedValue(new Error("not started")),
      play: vi.fn(),
    };
    const seeked = await safeSeekTo(player, 0);
    expect(seeked).toBe(false);
    player.play();
    expect(player.play).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it("reports a successful seek", async () => {
    const player = { seekTo: vi.fn().mockResolvedValue(undefined) };
    await expect(safeSeekTo(player, 0)).resolves.toBe(true);
  });
});
