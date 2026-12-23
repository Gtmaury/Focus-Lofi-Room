import { useCallback, useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import { createAudioPlayer, type AudioPlayer } from "expo-audio";

import { BUNDLED_TRACKS } from "@/audio/bundledTracks";
import { bundledSourceFor } from "@/audio/AudioTrackManifest";
import { buildQueue, nextPlayableId, nextQueueId, previousQueueId } from "@/audio/musicQueue";
import { createMusicPlayerState, fallbackState, musicOutputVolume } from "@/audio/musicState";
import { manifestChanged, playableTracks, validateManifest } from "@/audio/trackManifest";
import { startSynthTrack } from "@/audio/webSynthFallback";
import { effectiveVolume } from "@/domain/mixer";
import type { MixerState } from "@/domain/types";
import type { MusicPlayerState, Track, TrackManifest } from "@/types/audio";
import { readJson, writeJson } from "@/storage/adapter";
import { STORAGE_KEYS } from "@/storage/keys";
import { platformStore } from "@/storage/platformStore";

const FADE_MS = 800;

type SynthHandle = { stop: () => void; setVolume: (volume: number) => void };

function bundledManifest(): TrackManifest {
  return validateManifest({
    version: 2,
    updatedAt: "2026-12-23T00:00:00.000Z",
    tracks: BUNDLED_TRACKS,
  });
}

function manifestUrl(): string | null {
  const value = process.env.EXPO_PUBLIC_TRACKS_MANIFEST_URL?.trim();
  return value ? value : null;
}

export function useMusicPlayer(mixer: MixerState) {
  const [manifest, setManifest] = useState<TrackManifest>(() => bundledManifest());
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
  // Pause is a user decision: nothing in the effect below may clear it except Play.
  const userPausedRef = useRef(false);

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

  const advanceRef = useRef<(direction: 1 | -1) => void>(() => undefined);
  const failRef = useRef<(id: string) => void>(() => undefined);
  const playSeqRef = useRef(0);

  const playTrack = useCallback(
    async (track: Track) => {
      const seq = ++playSeqRef.current;
      stopSynth();
      setPlayer((current) => ({ ...current, status: "loading", currentTrackId: track.id, source: "stream" }));
      const bundled = bundledSourceFor(track.id);
      try {
        if (Platform.OS === "web") {
          if (!audioRef.current) {
            const audio = new Audio();
            audio.preload = "auto";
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
          if (seq !== playSeqRef.current) return;
          fadeTo(targetVolume);
        } else {
          stopStream();
          const native = createAudioPlayer(bundled ?? track.url);
          native.loop = true;
          native.volume = 0;
          nativeRef.current = native;
          native.play();
          if (seq !== playSeqRef.current) return;
          fadeTo(targetVolume);
        }
        setPlayer((current) => ({ ...current, status: "playing", currentTrackId: track.id, source: "stream" }));
        void persistPrefs(playerRef.current.shuffle, track.id);
      } catch (error) {
        if ((error as { name?: string })?.name === "AbortError") return; // superseded by a newer start
        console.warn(`[audio] could not play ${track.id}`, error);
        void failRef.current?.(track.id);
      }
    },
    [persistPrefs, targetVolume],
  );

  const enterFallback = useCallback(() => {
    // Only reachable on web now that the catalog always has bundled tracks.
    stopStream();
    setPlayer((current) => fallbackState(current, "synth"));
    if (!wantPlayRef.current || targetVolume <= 0) {
      stopSynth();
      return;
    }
    if (!synthRef.current) synthRef.current = startSynthTrack("lofi", 0);
    fadeTo(targetVolume);
  }, [targetVolume]);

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
      const cached = validateManifest(await readJson(platformStore, STORAGE_KEYS.tracksManifest, bundledManifest()));
      const prefs = await readJson<{ shuffle?: boolean; currentTrackId?: string | null }>(platformStore, STORAGE_KEYS.music, {});
      if (cancelled) return;
      const initial = cached.tracks.length ? cached : bundledManifest();
      setManifest(initial);
      const shuffle = Boolean(prefs.shuffle);
      const queue = refreshQueue(initial, shuffle, prefs.currentTrackId ?? null);
      const currentTrackId = prefs.currentTrackId && queue.includes(prefs.currentTrackId) ? prefs.currentTrackId : queue[0] ?? null;
      setPlayer((current) => ({ ...current, shuffle, queue, currentTrackId, status: current.status === "playing" ? current.status : "idle" }));

      const remote = manifestUrl();
      if (!remote) return;
      try {
        const response = await fetch(remote, { cache: "no-cache" });
        if (!response.ok) return;
        const next = validateManifest(await response.json());
        if (cancelled || !manifestChanged(manifestRef.current, next)) return;
        if (!playableTracks(next).length) return;
        await writeJson(platformStore, STORAGE_KEYS.tracksManifest, next);
        setManifest(next);
        setPlayer((current) => {
          const nextQueue = refreshQueue(next, current.shuffle, current.currentTrackId);
          const stillThere = current.currentTrackId && nextQueue.includes(current.currentTrackId);
          return {
            ...current,
            queue: nextQueue,
            currentTrackId: stillThere ? current.currentTrackId : nextQueue[0] ?? null,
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
    if (!shouldPlay) {
      wantPlayRef.current = false;
      stopFade();
      setOutputVolume(0);
      audioRef.current?.pause();
      nativeRef.current?.pause();
      stopSynth();
      setPlayer((current) => (current.status === "playing" || current.status === "fallback" ? { ...current, status: "paused" } : current));
      return;
    }

    // A paused track stays paused until the user presses Play; only volume is re-applied.
    if (userPausedRef.current) {
      setOutputVolume(targetVolume);
      return;
    }

    if (playerRef.current.status === "playing" && (audioRef.current?.src || nativeRef.current)) {
      setOutputVolume(targetVolume);
      return;
    }

    if (playerRef.current.status === "loading") return;

    wantPlayRef.current = true;
    void playById(playerRef.current.currentTrackId ?? playerRef.current.queue[0] ?? null);
  }, [lofiEnabled, playById, player.status, targetVolume]);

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
      userPausedRef.current = false;
      wantPlayRef.current = true;
      void playById(nextId);
    },
    [enterFallback, playById],
  );
  advanceRef.current = advance;

  const pause = useCallback(() => {
    userPausedRef.current = true;
    wantPlayRef.current = false;
    stopFade();
    audioRef.current?.pause();
    nativeRef.current?.pause();
    stopSynth();
    setPlayer((current) => ({ ...current, status: "paused" }));
  }, []);

  const resume = useCallback(() => {
    userPausedRef.current = false;
    wantPlayRef.current = true;
    if (audioRef.current?.src) {
      void audioRef.current.play().catch((error) => console.warn("[audio] resume failed", error));
      fadeTo(targetVolume);
      setPlayer((current) => ({ ...current, status: "playing" }));
      return;
    }
    if (nativeRef.current) {
      nativeRef.current.play();
      fadeTo(targetVolume);
      setPlayer((current) => ({ ...current, status: "playing" }));
      return;
    }
    void playById(playerRef.current.currentTrackId ?? playerRef.current.queue[0] ?? null);
  }, [playById, targetVolume]);

  const togglePlay = useCallback(() => {
    const status = playerRef.current.status;
    if (status === "playing" || status === "fallback") {
      pause();
      return;
    }
    resume();
  }, [pause, resume]);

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
      userPausedRef.current = false;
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
