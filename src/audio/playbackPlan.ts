import type { AudioTrackId, MixerState } from "@/domain/types";
import { AUDIO_TRACK_IDS } from "@/domain/types";
import { effectiveVolume } from "@/domain/mixer";

export type PlaybackPlatform = "web" | "native";
export type MusicSource = "stream" | "bundled" | "synth";

/** Stream when the manifest has a playable URL; bundled tracks supply that URL on every platform. */
export function resolveMusicSource(platform: PlaybackPlatform, playableCount: number): MusicSource {
  if (playableCount > 0) return "stream";
  return platform === "native" ? "bundled" : "synth";
}

export type LayerAction = { id: AudioTrackId; volume: number; shouldPlay: boolean; missing: boolean };
/** The layer state the mixer engine must apply, so a late player setup can re-apply it. */
export function planMixerLayers(mixer: MixerState, available: (id: AudioTrackId) => boolean): LayerAction[] {
  return AUDIO_TRACK_IDS.filter((id) => id !== "lofi").map((id) => {
    const volume = effectiveVolume(mixer, id);
    return { id, volume, shouldPlay: volume > 0, missing: !available(id) };
  });
}

type LayerPlayer = { volume: number; playing: boolean; play: () => void; pause: () => void };

/**
 * Applies the plan to the ambient players. Ambient players must never take the media session:
 * only the music playlist owns the lock screen and notification.
 */
export function applyMixerLayers(plan: LayerAction[], players: Partial<Record<AudioTrackId, LayerPlayer>>): void {
  for (const layer of plan) {
    const player = players[layer.id];
    if (!player) continue;
    player.volume = layer.volume;
    if (layer.shouldPlay) {
      if (!player.playing) player.play();
    } else if (player.playing) {
      player.pause();
    }
  }
}

type Seekable = { seekTo: (seconds: number) => Promise<void> };

/**
 * Android rejects seekTo on an unstarted player. Swallow that so play() still fires,
 * but report it so the failure is visible in logs.
 */
export async function safeSeekTo(player: Seekable, seconds: number): Promise<boolean> {
  try {
    await player.seekTo(seconds);
    return true;
  } catch (error) {
    console.warn("[audio] seekTo failed, continuing playback", error);
    return false;
  }
}
