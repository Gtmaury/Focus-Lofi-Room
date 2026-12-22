import { useCallback, useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import { createAudioPlayer, type AudioPlayer } from "expo-audio";

import bundledManifest from "../../assets/audio/tracks.json";
import { LOFI_SOURCE } from "@/audio/AudioTrackManifest";
import { buildQueue, nextPlayableId, nextQueueId, previousQueueId } from "@/audio/musicQueue";
import { createMusicPlayerState, fallbackState, musicOutputVolume } from "@/audio/musicState";
import { resolveMusicSource } from "@/audio/playbackPlan";
import { manifestChanged, playableTracks, validateManifest } from "@/audio/trackManifest";
import { startSynthTrack } from "@/audio/webSynthFallback";
import { effectiveVolume } from "@/domain/mixer";
import type { MixerState } from "@/domain/types";
import type { MusicPlayerState, Track, TrackManifest } from "@/types/audio";
import { readJson, writeJson } from "@/storage/adapter";
import { STORAGE_KEYS } from "@/storage/keys";
import { platformStore } from "@/storage/platformStore";

const FADE_MS = 1000;

type SynthHandle = { stop: () => void; setVolume: (volume: number) => void };

function manifestUrl(): string | null {
  const value = process.env.EXPO_PUBLIC_TRACKS_MANIFEST_URL?.trim();
  return value ? value : null;
}

export function useMusicPlayer(mixer: MixerState) {
  const [manifest, setManifest] = useState<TrackManifest>(() => validateManifest(bundledManifest));
  const [player, setPlayer] = useState<MusicPlayerState>(() => createMusicPlayerState());
  const playerRef = useRef(player);
  playerRef.current = player;
  const manifestRef = useRef(manifest);
  manifestRef.current = manifest;
  const failedRef = useRef<Set<string>>(new Set());
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const nativeRef = useRef<AudioPlayer | null>(null);
  const synthRef = useRef<SynthHandle | null>(null);
  const fadeRef = useRef<number | null>(null);
  const wantPlayRef = useRef(false);

  const lofiEnabled = mixer.tracks.lofi.enabled;
  const targetVolume = musicOutputVolume(
    { volume: mixer.tracks.lofi.volume, muted: mixer.masterMuted },
    lofiEnabled,
  );

  const persistPrefs = useCallback(async (shuffle: boolean, currentTrackId: string | null) => {
    await writeJson(platformStore, STORAGE_KEYS.music, { shuffle, currentTrackId });
  }, []);

  const stopFade = () => {
    if (fadeRef.current != null) {
      clearInterval(fadeRef.current);
      fadeRef.current = null;
    }
  };

  const setOutputVolume = (volume: number) => {
    if (audioRef.current) audioRef.current.volume = volume;
    if (nativeRef.current) nativeRef.current.volume = volume;
    synthRef.current?.setVolume(volume);
  };

  const fadeTo = (volume: number) => {
    stopFade();
    const start = audioRef.current?.volume ?? nativeRef.current?.volume ?? 0;
    const started = Date.now();
    fadeRef.current = setInterval(() => {
      const t = Math.min(1, (Date.now() - started) / FADE_MS) as number;
      setOutputVolume(start + (volume - start) * t);
      if (t >= 1) stopFade();
    }, 50) as unknown as number;
  };

  const stopSynth = () => {
    synthRef.current?.stop();
    synthRef.current = null;
  };

  const stopStream = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.removeAttribute("src");
      audioRef.current.load();
    }
    if (nativeRef.current) {
      try {
        nativeRef.current.pause();
        nativeRef.current.release();
      } catch (error) {
        console.warn("[audio] could not release the native player", error);
      }
      nativeRef.current = null;
    }
  };

  const enterFallback = useCallback(() => {
    const source = resolveMusicSource(Platform.OS === "web" ? "web" : "native", playerRef.current.queue.length);

    if (source === "bundled") {
      // Android/iOS: the manifest has no playable stream, so loop the bundled lofi.mp3.
      setPlayer((current) => fallbackState(current, "bundled"));
      if (!wantPlayRef.current || targetVolume <= 0) {
        stopFade();
        nativeRef.current?.pause();
        return;
      }
      if (!nativeRef.current) {
        try {
          const native = createAudioPlayer(LOFI_SOURCE);
          native.loop = true;
          native.volume = 0;
          nativeRef.current = native;
        } catch (error) {
          console.warn("[audio] could not load the bundled lofi loop", error);
          return;
        }
      }
      nativeRef.current.loop = true;
      try {
        nativeRef.current.play();
      } catch (error) {
        console.warn("[audio] bundled lofi playback failed", error);
        return;
      }
      fadeTo(targetVolume);
      return;
    }

    stopStream();
    setPlayer((current) => fallbackState(current, "synth"));
    if (!wantPlayRef.current || targetVolume <= 0) {
      stopSynth();
      return;
    }
    if (!synthRef.current) synthRef.current = startSynthTrack("lofi", 0);
    fadeTo(targetVolume);
  }, [targetVolume]);

  const playTrack = useCallback(
    async (track: Track) => {
      stopSynth();
      setPlayer((current) => ({ ...current, status: "loading", currentTrackId: track.id }));
      try {
        if (Platform.OS === "web") {
          if (!audioRef.current) {
            const audio = new Audio();
            audio.preload = "none";
            if (/^https?:\/\//i.test(track.url) && typeof window !== "undefined" && !track.url.startsWith(window.location.origin)) {
              audio.crossOrigin = "anonymous";
            }
            audio.addEventListener("ended", () => {
              void advanceRef.current?.(1);
            });
            audio.addEventListener("error", () => {
              void failRef.current?.(track.id);
            });
            audioRef.current = audio;
          }
          const audio = audioRef.current;
          audio.pause();
          audio.src = track.url;
          audio.volume = 0;
          await audio.play();
          fadeTo(targetVolume);
        } else {
          stopStream();
          const native = createAudioPlayer(track.url);
          native.loop = false;
          native.volume = 0;
          nativeRef.current = native;
          native.play();
          fadeTo(targetVolume);
        }
        setPlayer((current) => ({ ...current, status: "playing", currentTrackId: track.id }));
        void persistPrefs(playerRef.current.shuffle, track.id);
      } catch (error) {
        console.warn(`[audio] could not play ${track.id}`, error);
        void failRef.current?.(track.id);
      }
    },
    [persistPrefs, targetVolume],
  );

  const failRef = useRef<(id: string) => void>(() => undefined);
  const advanceRef = useRef<(direction: 1 | -1) => void>(() => undefined);

  const playById = useCallback(
    async (trackId: string | null) => {
      if (!trackId) {
        enterFallback();
        return;
      }
      const track = playableTracks(manifestRef.current, failedRef.current).find((item) => item.id === trackId);
      if (!track) {
        enterFallback();
        return;
      }
      await playTrack(track);
    },
    [enterFallback, playTrack],
  );

  failRef.current = (id: string) => {
    failedRef.current.add(id);
    const nextId = nextPlayableId(playerRef.current.queue, id, failedRef.current);
    if (!nextId) {
      enterFallback();
      return;
    }
    void playById(nextId);
  };

  const refreshQueue = useCallback((nextManifest: TrackManifest, shuffle: boolean, currentId: string | null) => {
    const ids = playableTracks(nextManifest, failedRef.current).map((track) => track.id);
    return buildQueue(ids, shuffle, currentId);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function boot() {
      const cached = validateManifest(await readJson(platformStore, STORAGE_KEYS.tracksManifest, bundledManifest));
      const prefs = await readJson<{ shuffle?: boolean; currentTrackId?: string | null }>(platformStore, STORAGE_KEYS.music, {});
      if (cancelled) return;
      const initial = cached.tracks.length ? cached : validateManifest(bundledManifest);
      setManifest(initial);
      const shuffle = Boolean(prefs.shuffle);
      const queue = refreshQueue(initial, shuffle, prefs.currentTrackId ?? null);
      const currentTrackId = prefs.currentTrackId && queue.includes(prefs.currentTrackId) ? prefs.currentTrackId : queue[0] ?? null;
      setPlayer((current) => ({ ...current, shuffle, queue, currentTrackId, status: queue.length ? "idle" : "fallback" }));

      const remote = manifestUrl();
      if (!remote) return;
      try {
        const response = await fetch(remote, { cache: "no-cache" });
        if (!response.ok) return;
        const next = validateManifest(await response.json());
        if (cancelled || !manifestChanged(manifestRef.current, next)) return;
        await writeJson(platformStore, STORAGE_KEYS.tracksManifest, next);
        setManifest(next);
        setPlayer((current) => {
          const nextQueue = refreshQueue(next, current.shuffle, current.currentTrackId);
          const stillThere = current.currentTrackId && nextQueue.includes(current.currentTrackId);
          return {
            ...current,
            queue: nextQueue,
            currentTrackId: stillThere ? current.currentTrackId : nextQueue[0] ?? null,
            status: nextQueue.length ? (current.status === "fallback" ? "idle" : current.status) : "fallback",
          };
        });
      } catch (error) {
        console.warn("[audio] remote track manifest unavailable, keeping the bundled queue", error);
      }
    }
    void boot();
    return () => {
      cancelled = true;
      stopFade();
      stopStream();
      stopSynth();
    };
  }, [refreshQueue]);

  useEffect(() => {
    const shouldPlay = lofiEnabled && targetVolume > 0;
    wantPlayRef.current = shouldPlay;
    if (!shouldPlay) {
      stopFade();
      setOutputVolume(0);
      audioRef.current?.pause();
      nativeRef.current?.pause();
      stopSynth();
      setPlayer((current) => (current.status === "playing" || current.status === "fallback" ? { ...current, status: "paused" } : current));
      return;
    }

    if (playerRef.current.queue.length === 0) {
      enterFallback();
      return;
    }

    if (playerRef.current.status === "fallback") {
      void playById(playerRef.current.currentTrackId ?? playerRef.current.queue[0] ?? null);
      return;
    }

    if (playerRef.current.status === "paused" && (audioRef.current?.src || nativeRef.current)) {
      void audioRef.current?.play().catch(() => undefined);
      nativeRef.current?.play();
      fadeTo(targetVolume);
      setPlayer((current) => ({ ...current, status: current.currentTrackId ? "playing" : "fallback" }));
      return;
    }

    if (playerRef.current.status === "idle" || playerRef.current.status === "paused") {
      void playById(playerRef.current.currentTrackId ?? playerRef.current.queue[0] ?? null);
      return;
    }

    setOutputVolume(targetVolume);
  }, [enterFallback, lofiEnabled, playById, player.queue.length, player.status, targetVolume]);

  const advance = useCallback(
    (direction: 1 | -1) => {
      const queue = playerRef.current.queue;
      const nextId =
        direction === 1
          ? nextPlayableId(queue, playerRef.current.currentTrackId, failedRef.current)
          : previousQueueId(queue, playerRef.current.currentTrackId);
      if (!nextId || failedRef.current.has(nextId)) {
        const fallbackId = nextPlayableId(queue, playerRef.current.currentTrackId, failedRef.current);
        if (!fallbackId) {
          enterFallback();
          return;
        }
        void playById(fallbackId);
        return;
      }
      void playById(nextId);
    },
    [enterFallback, playById],
  );
  advanceRef.current = advance;

  const togglePlay = useCallback(() => {
    if (playerRef.current.status === "playing" || playerRef.current.status === "fallback") {
      wantPlayRef.current = false;
      audioRef.current?.pause();
      nativeRef.current?.pause();
      stopSynth();
      setPlayer((current) => ({ ...current, status: "paused" }));
      return;
    }
    wantPlayRef.current = true;
    if (playerRef.current.queue.length === 0) {
      enterFallback();
      return;
    }
    void playById(playerRef.current.currentTrackId ?? playerRef.current.queue[0] ?? null);
  }, [enterFallback, playById]);

  const toggleShuffle = useCallback(() => {
    setPlayer((current) => {
      const shuffle = !current.shuffle;
      const ids = playableTracks(manifestRef.current, failedRef.current).map((track) => track.id);
      const queue = buildQueue(ids, shuffle, current.currentTrackId);
      void persistPrefs(shuffle, current.currentTrackId);
      return { ...current, shuffle, queue };
    });
  }, [persistPrefs]);

  const currentTrack = manifest.tracks.find((track) => track.id === player.currentTrackId) ?? null;

  return {
    music: player,
    currentTrack,
    trackCount: player.queue.length,
    tracks: playableTracks(manifest, failedRef.current),
    playTrack: (id: string) => {
      wantPlayRef.current = true;
      void playById(id);
    },
    togglePlay,
    next: () => advance(1),
    previous: () => advance(-1),
    toggleShuffle,
    musicVolume: effectiveVolume(mixer, "lofi"),
  };
}
