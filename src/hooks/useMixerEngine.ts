import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";

import { AUDIO_MODE } from "@/audio/audioMode";
import { AudioTrackManifest, CHIME_SOURCE } from "@/audio/AudioTrackManifest";
import { applyMixerLayers, planMixerLayers, safeSeekTo } from "@/audio/playbackPlan";
import { playSynthChime, startSynthTrack } from "@/audio/webSynthFallback";
import { AUDIO_TRACK_IDS, type AudioTrackId, type MixerState } from "@/domain/types";

type SynthHandle = { stop: () => void; setVolume: (volume: number) => void };

/**
 * `musicPlaying` re-runs the layers when music resumes: losing audio focus to another app pauses
 * every player, and pressing Play (in the app or on the notification) should bring them back.
 */
export function useMixerEngine(mixer: MixerState, musicPlaying: boolean) {
  const players = useRef<Partial<Record<AudioTrackId, AudioPlayer>>>({});
  const synths = useRef<Partial<Record<AudioTrackId, SynthHandle>>>({});
  const chime = useRef<AudioPlayer | null>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function setup() {
      try {
        await setAudioModeAsync(AUDIO_MODE);
      } catch (error) {
        console.warn("[audio] audio mode unavailable, continuing", error);
      }

      for (const track of AudioTrackManifest) {
        if (track.id === "lofi") continue; // the music player owns the lofi layer
        try {
          const player = createAudioPlayer(track.source);
          player.loop = true;
          player.volume = 0;
          players.current[track.id] = player;
        } catch (error) {
          console.warn(`[audio] could not create the ${track.id} layer`, error);
        }
      }

      try {
        chime.current = createAudioPlayer(CHIME_SOURCE);
        chime.current.loop = false;
      } catch (error) {
        console.warn("[audio] could not create the chime player", error);
        chime.current = null;
      }

      if (!cancelled) setIsReady(true);
    }

    void setup();

    return () => {
      cancelled = true;
      for (const id of AUDIO_TRACK_IDS) {
        players.current[id]?.release();
        synths.current[id]?.stop();
      }
      chime.current?.release();
    };
  }, []);

  useEffect(() => {
    const plan = planMixerLayers(mixer, (id) => Boolean(players.current[id]));
    applyMixerLayers(plan, players.current);
    if (Platform.OS !== "web") return;
    for (const layer of plan) {
      if (players.current[layer.id]) continue;
      if (layer.shouldPlay) {
        if (!synths.current[layer.id]) {
          const handle = startSynthTrack(layer.id, layer.volume);
          if (handle) synths.current[layer.id] = handle;
        } else {
          synths.current[layer.id]?.setVolume(layer.volume);
        }
      } else if (synths.current[layer.id]) {
        synths.current[layer.id]?.stop();
        delete synths.current[layer.id];
      }
    }
  }, [mixer, isReady, musicPlaying]);

  async function playChime() {
    if (chime.current) {
      chime.current.volume = mixer.masterMuted ? 0 : 0.8;
      await safeSeekTo(chime.current, 0);
      try {
        chime.current.play();
      } catch (error) {
        console.warn("[audio] chime playback failed", error);
      }
      return;
    }
    if (Platform.OS === "web" && !mixer.masterMuted) {
      playSynthChime();
    }
  }

  return { playChime, isReady };
}
