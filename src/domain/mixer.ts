import { AUDIO_TRACK_IDS, type AudioTrack, type AudioTrackId, type MixerState } from "./types";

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
    next.tracks[id] = {
      enabled: Boolean(incoming.enabled),
      volume: clampVolume(typeof incoming.volume === "number" ? incoming.volume : fallback.tracks[id].volume),
    };
  }
  return next;
}

export function setTrackEnabled(state: MixerState, id: AudioTrackId, enabled: boolean): MixerState {
  return {
    ...state,
    tracks: {
      ...state.tracks,
      [id]: { ...state.tracks[id], enabled },
    },
  };
}

export function setTrackVolume(state: MixerState, id: AudioTrackId, volume: number): MixerState {
  return {
    ...state,
    tracks: {
      ...state.tracks,
      [id]: { ...state.tracks[id], volume: clampVolume(volume) },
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

export function anyTrackAudible(state: MixerState): boolean {
  return AUDIO_TRACK_IDS.some((id) => effectiveVolume(state, id) > 0);
}
