import { describe, expect, it } from "vitest";

import { createDefaultMixerState, setMasterMuted, setTrackEnabled, setTrackVolume } from "../src/domain/mixer";
import type { AudioTrack } from "../src/domain/types";
import { createMemoryStore } from "../src/storage/adapter";
import { loadMixer, persistMixer } from "../src/storage/persist";

const tracks: AudioTrack[] = [
  { id: "lofi", label: "Lofi Loop", source: "lofi.mp3", defaultVolume: 0.55, loop: true },
  { id: "rain", label: "Rain", source: "rain.mp3", defaultVolume: 0.45, loop: true },
  { id: "fireplace", label: "Fireplace", source: "fireplace.mp3", defaultVolume: 0.4, loop: true },
  { id: "keyboard", label: "Mechanical Keyboard", source: "keyboard.mp3", defaultVolume: 0.35, loop: true },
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
    expect(restored.masterMuted).toBe(true);

    const unmuted = setMasterMuted(restored, false);
    await persistMixer(store, unmuted);
    expect((await loadMixer(store, tracks)).masterMuted).toBe(false);
  });
});
