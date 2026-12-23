import { describe, expect, it } from "vitest";

import {
  createDefaultMixerState,
  displayVolume,
  effectiveVolume,
  normalizeMixerState,
  setMasterMuted,
  setTrackEnabled,
  setTrackVolume,
} from "../src/domain/mixer";
import type { AudioTrack } from "../src/domain/types";
import { createMemoryStore } from "../src/storage/adapter";
import { loadMixer, persistMixer } from "../src/storage/persist";

const tracks: AudioTrack[] = [
  { id: "lofi", label: "Music", source: "lofi.mp3", defaultVolume: 0.65, loop: true },
  { id: "rain", label: "Rain", source: "rain.mp3", defaultVolume: 0.75, loop: true },
  { id: "fireplace", label: "Fireplace", source: "fireplace.mp3", defaultVolume: 0.4, loop: true },
  { id: "vinyl", label: "Vinyl Crackle", source: "vinyl.mp3", defaultVolume: 0.35, loop: true },
  { id: "cafe", label: "Café", source: "cafe.mp3", defaultVolume: 0.15, loop: true },
];

describe("ambient mixer persistence", () => {
  it("enables lofi and rain, adjusts volume, mutes, and persists", async () => {
    const store = createMemoryStore();
    let mixer = createDefaultMixerState(tracks);
    mixer = setTrackEnabled(mixer, "lofi", true);
    mixer = setTrackEnabled(mixer, "rain", true);
    mixer = setTrackVolume(mixer, "lofi", 0.8);
    mixer = setTrackVolume(mixer, "rain", 0.25);
    mixer = setMasterMuted(mixer, true);

    await persistMixer(store, mixer);
    const restored = await loadMixer(store, tracks);

    expect(restored.tracks.lofi.enabled).toBe(true);
    expect(restored.tracks.rain.enabled).toBe(true);
    expect(restored.tracks.lofi.volume).toBe(0.8);
    expect(restored.tracks.rain.volume).toBe(0.25);
    expect(restored.tracks.vinyl.volume).toBe(0.35);
    expect(restored.tracks.cafe.volume).toBe(0.15);
    expect(restored.masterMuted).toBe(true);

    const unmuted = setMasterMuted(restored, false);
    await persistMixer(store, unmuted);
    expect((await loadMixer(store, tracks)).masterMuted).toBe(false);
  });
});

describe("ambient sliders and toggles", () => {
  it("enables a channel when its slider leaves zero and disables it at zero", () => {
    const mixer = setTrackVolume(createDefaultMixerState(tracks), "rain", 0.3);
    expect(mixer.tracks.rain).toEqual({ enabled: true, volume: 0.3 });
    expect(effectiveVolume(mixer, "rain")).toBe(0.3);
    expect(setTrackVolume(mixer, "rain", 0).tracks.rain).toEqual({ enabled: false, volume: 0 });
  });

  it("reads zero while off and restores the previous volume when toggled back on", () => {
    const set = setTrackVolume(createDefaultMixerState(tracks), "vinyl", 0.6);
    const off = setTrackEnabled(set, "vinyl", false);
    expect(displayVolume(off, "vinyl")).toBe(0);
    expect(displayVolume(setTrackEnabled(off, "vinyl", true), "vinyl")).toBe(0.6);
  });

  it("uses the default volume when toggled on after being dragged to zero", () => {
    const zero = setTrackVolume(createDefaultMixerState(tracks), "rain", 0);
    expect(setTrackEnabled(zero, "rain", true).tracks.rain).toEqual({ enabled: true, volume: 0.75 });
  });

  it("shows 0 for every channel that has never been turned on", () => {
    const mixer = createDefaultMixerState(tracks);
    for (const id of ["rain", "fireplace", "vinyl", "cafe"] as const) expect(displayVolume(mixer, id)).toBe(0);
  });

  it("repairs a saved channel that was enabled with no volume", () => {
    const restored = normalizeMixerState({ tracks: { cafe: { enabled: true, volume: 0 } } }, tracks);
    expect(restored.tracks.cafe.enabled).toBe(false);
  });
});
