import { useEffect, useRef } from "react";
import { Platform } from "react-native";
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";

import { AudioTrackManifest, CHIME_SOURCE } from "@/audio/AudioTrackManifest";
import { playSynthChime, startSynthTrack } from "@/audio/webSynthFallback";
import { anyTrackAudible, effectiveVolume } from "@/domain/mixer";
import { AUDIO_TRACK_IDS, type AudioTrackId, type MixerState } from "@/domain/types";

type SynthHandle = { stop: () => void; setVolume: (volume: number) => void };

export function useMixerEngine(mixer: MixerState) {
  const players = useRef<Partial<Record<AudioTrackId, AudioPlayer>>>({});
  const synths = useRef<Partial<Record<AudioTrackId, SynthHandle>>>({});
  const chime = useRef<AudioPlayer | null>(null);
  const ready = useRef(false);

  useEffect(() => {
    let cancelled = false;

    async function setup() {
      try {
        await setAudioModeAsync({
          playsInSilentMode: true,
          shouldPlayInBackground: true,
          interruptionMode: "mixWithOthers",
        });
      } catch {
        // web / unsupported environments still continue
      }

      for (const track of AudioTrackManifest) {
        if (track.id === "lofi") continue; // streaming player + synth fallback own the lofi layer
        try {
          const player = createAudioPlayer(track.source);
          player.loop = true;
          player.volume = 0;
          players.current[track.id] = player;
        } catch {
          if (Platform.OS === "web") {
            // synth fallback is started lazily when the track is enabled
          }
        }
      }

      try {
        chime.current = createAudioPlayer(CHIME_SOURCE);
        chime.current.loop = false;
      } catch {
        chime.current = null;
      }

      if (!cancelled) ready.current = true;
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
    const audible = anyTrackAudible(mixer);

    for (const id of AUDIO_TRACK_IDS) {
      if (id === "lofi") continue;
      const volume = effectiveVolume(mixer, id);
      const player = players.current[id];
      if (player) {
        player.volume = volume;
        if (volume > 0) {
          if (!player.playing) player.play();
        } else if (player.playing) {
          player.pause();
        }
      } else if (Platform.OS === "web") {
        if (volume > 0) {
          if (!synths.current[id]) {
            const handle = startSynthTrack(id, volume);
            if (handle) synths.current[id] = handle;
          } else {
            synths.current[id]?.setVolume(volume);
          }
        } else if (synths.current[id]) {
          synths.current[id]?.stop();
          delete synths.current[id];
        }
      }
    }

    const lead = players.current.lofi ?? players.current.rain ?? players.current.fireplace ?? players.current.keyboard;
    if (lead && Platform.OS !== "web") {
      try {
        lead.setActiveForLockScreen(audible, {
          title: "Focus Lofi Room",
          artist: "Ambient mixer",
        });
      } catch {
        // lock screen controls are best-effort
      }
    }
  }, [mixer]);

  async function playChime() {
    try {
      if (chime.current) {
        chime.current.volume = mixer.masterMuted ? 0 : 0.8;
        await chime.current.seekTo(0);
        chime.current.play();
        return;
      }
    } catch {
      // fall through to synth
    }
    if (Platform.OS === "web" && !mixer.masterMuted) {
      playSynthChime();
    }
  }

  return { playChime };
}
