import { AUDIO_TRACK_IDS, type AudioTrack, type AudioTrackId, type MixerState } from "./types";

export const DEFAULT_TRACK_VOLUMES: Record<AudioTrackId, number> = {
  lofi: 0.65,
  rain: 0.75,
  fireplace: 0.4,
  vinyl: 0.35,
  cafe: 0.15,
};

export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function createDefaultMixerState(tracks: AudioTrack[]): MixerState {
  const record = {} as MixerState["tracks"];
  for (const id of AUDIO_TRACK_IDS) {
    const track = tracks.find((item) => item.id === id);
    record[id] = {
      enabled: false,
      volume: clampVolume(track?.defaultVolume ?? 0.6),
    };
  }
  return { masterMuted: false, tracks: record };
}

export function normalizeMixerState(raw: unknown, tracks: AudioTrack[]): MixerState {
  const fallback = createDefaultMixerState(tracks);
  if (!raw || typeof raw !== "object") return fallback;
  const value = raw as Partial<MixerState>;
  const next: MixerState = {
    masterMuted: Boolean(value.masterMuted),
    tracks: { ...fallback.tracks },
  };
  for (const id of AUDIO_TRACK_IDS) {
    const incoming = value.tracks?.[id];
    if (!incoming) continue;
    const volume = clampVolume(typeof incoming.volume === "number" ? incoming.volume : fallback.tracks[id].volume);
    next.tracks[id] = { enabled: Boolean(incoming.enabled) && volume > 0, volume };
  }
  return next;
}

/** Turning a channel off keeps its volume, so turning it back on restores it. */
export function setTrackEnabled(state: MixerState, id: AudioTrackId, enabled: boolean): MixerState {
  const stored = state.tracks[id].volume;
  const volume = enabled && stored <= 0 ? DEFAULT_TRACK_VOLUMES[id] : stored;
  return {
    ...state,
    tracks: {
      ...state.tracks,
      [id]: { enabled, volume },
    },
  };
}

/** The slider is also the switch: any volume above zero enables the channel, zero disables it. */
export function setTrackVolume(state: MixerState, id: AudioTrackId, volume: number): MixerState {
  const next = clampVolume(volume);
  return {
    ...state,
    tracks: {
      ...state.tracks,
      [id]: { enabled: next > 0, volume: next },
    },
  };
}

export function setMasterMuted(state: MixerState, masterMuted: boolean): MixerState {
  return { ...state, masterMuted };
}

export function effectiveVolume(state: MixerState, id: AudioTrackId): number {
  if (state.masterMuted || !state.tracks[id].enabled) return 0;
  return state.tracks[id].volume;
}

/** Slider position and percent: a disabled channel always reads zero. */
export function displayVolume(state: MixerState, id: AudioTrackId): number {
  return state.tracks[id].enabled ? state.tracks[id].volume : 0;
}

export function anyTrackAudible(state: MixerState): boolean {
  return AUDIO_TRACK_IDS.some((id) => effectiveVolume(state, id) > 0);
}
