import type { MusicPlayerState, MusicPlaybackStatus } from "@/types/audio";

export function createMusicPlayerState(partial?: Partial<MusicPlayerState>): MusicPlayerState {
  return {
    status: partial?.status ?? "idle",
    currentTrackId: partial?.currentTrackId ?? null,
    queue: partial?.queue ?? [],
    shuffle: partial?.shuffle ?? false,
    volume: partial?.volume ?? 0.55,
    muted: partial?.muted ?? false,
  };
}

export function musicOutputVolume(state: Pick<MusicPlayerState, "volume" | "muted">, enabled: boolean): number {
  if (!enabled || state.muted) return 0;
  return Math.min(1, Math.max(0, state.volume));
}

export function fallbackState(state: MusicPlayerState, source: "bundled" | "synth" = "synth"): MusicPlayerState {
  return {
    ...state,
    status: "fallback",
    currentTrackId: null,
    source,
  };
}

export function withStatus(state: MusicPlayerState, status: MusicPlaybackStatus): MusicPlayerState {
  return { ...state, status };
}
