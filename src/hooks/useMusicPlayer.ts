import { useCallback, useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import { Asset } from "expo-asset";
import { createAudioPlaylist, type AudioSource } from "expo-audio";

import { BUNDLED_TRACKS } from "@/audio/bundledTracks";
import { bundledSourceFor } from "@/audio/AudioTrackManifest";
import { createNativeMusicSession, type MusicSessionEvent, type NativeMusicSession } from "@/audio/nativeMusicSession";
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

function playlistSource(manifest: TrackManifest, id: string): AudioSource {
  const bundled = bundledSourceFor(id);
  if (bundled != null) {
    const asset = Asset.fromModule(bundled);
    return { uri: asset.localUri ?? asset.uri };
  }
  return { uri: manifest.tracks.find((track) => track.id === id)?.url ?? "" };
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
  const sessionRef = useRef<NativeMusicSession | null>(null);
  const sessionEventRef = useRef<(event: MusicSessionEvent) => void>(() => undefined);
  const webTrackIdRef = useRef<string | null>(null);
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
    sessionRef.current?.setVolume(volume);
    synthRef.current?.setVolume(volume);
  };

  const fadeTo = (volume: number) => {
    stopFade();
    const start = audioRef.current?.volume ?? 0;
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
  };

  const nativeSession = () => {
    sessionRef.current ??= createNativeMusicSession({
      createPlaylist: (sources) => createAudioPlaylist({ sources, loop: "all" }),
      sourceFor: (id) => playlistSource(manifestRef.current, id),
      metadataFor: (id) => {
        const track = manifestRef.current.tracks.find((item) => item.id === id);
        return { title: track?.title ?? "Focus Lofi Room", artist: track?.artist ?? "Focus Lofi" };
      },
      onEvent: (event) => sessionEventRef.current(event),
    });
    return sessionRef.current;
  };

  const queueIds = () =>
    playerRef.current.queue.length
      ? playerRef.current.queue
      : playableTracks(manifestRef.current, failedRef.current).map((track) => track.id);

  const advanceRef = useRef<(direction: 1 | -1) => void>(() => undefined);
  const failRef = useRef<(id: string) => void>(() => undefined);
  const playSeqRef = useRef(0);

  const playTrack = useCallback(
    async (track: Track) => {
      const seq = ++playSeqRef.current;
      stopSynth();
      setPlayer((current) => ({ ...current, status: "loading", currentTrackId: track.id, source: "stream" }));
      try {
        if (Platform.OS === "web") {
          if (!audioRef.current) {
            const audio = new Audio();
            audio.preload = "auto";
            audio.addEventListener("ended", () => {
              void advanceRef.current?.(1);
            });
            audio.addEventListener("error", () => {
              if (webTrackIdRef.current) void failRef.current?.(webTrackIdRef.current);
            });
            audioRef.current = audio;
          }
          const audio = audioRef.current;
          audio.pause();
          webTrackIdRef.current = track.id;
          audio.src = track.url;
          audio.volume = 0;
          await audio.play();
          if (seq !== playSeqRef.current) return;
          fadeTo(targetVolume);
        } else {
          // No JS fade: timers are throttled once the app is in the background.
          const session = nativeSession();
          session.setQueue(queueIds(), track.id);
          session.select(track.id);
          session.setVolume(targetVolume);
          session.play();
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

  sessionEventRef.current = (event) => {
    if (event.type === "track") {
      setPlayer((current) => ({ ...current, currentTrackId: event.trackId }));
      void persistPrefs(playerRef.current.shuffle, event.trackId);
      return;
    }
    // Play or pause from the notification, lock screen, a headset or an audio focus change.
    userPausedRef.current = !event.playing;
    wantPlayRef.current = event.playing;
    setPlayer((current) => ({ ...current, status: event.playing ? "playing" : "paused" }));
  };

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
      // A cached manifest is only a copy of the remote one; without a remote the bundled catalog wins.
      const cached = manifestUrl()
        ? validateManifest(await readJson(platformStore, STORAGE_KEYS.tracksManifest, bundledManifest()))
        : bundledManifest();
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
      sessionRef.current?.dispose();
      sessionRef.current = null;
    };
  }, [refreshQueue]);

  useEffect(() => {
    if (sessionRef.current?.hasPlaylist()) sessionRef.current.setQueue(player.queue, playerRef.current.currentTrackId);
  }, [player.queue]);

  useEffect(() => {
    // Switching the channel off and on again is a request to play, so it ends an earlier pause.
    if (!lofiEnabled) userPausedRef.current = false;
    const shouldPlay = lofiEnabled && targetVolume > 0;
    if (!shouldPlay) {
      wantPlayRef.current = false;
      stopFade();
      setOutputVolume(0);
      audioRef.current?.pause();
      sessionRef.current?.stop();
      stopSynth();
      setPlayer((current) => (current.status === "playing" || current.status === "fallback" ? { ...current, status: "paused" } : current));
      return;
    }

    // A paused track stays paused until the user presses Play; only volume is re-applied.
    if (userPausedRef.current) {
      setOutputVolume(targetVolume);
      return;
    }

    if (playerRef.current.status === "playing" && (audioRef.current?.src || sessionRef.current?.hasPlaylist())) {
      setOutputVolume(targetVolume);
      return;
    }

    if (playerRef.current.status === "loading" || !playerRef.current.queue.length) return;

    wantPlayRef.current = true;
    void playById(playerRef.current.currentTrackId ?? playerRef.current.queue[0] ?? null);
  }, [lofiEnabled, playById, player.queue.length, player.status, targetVolume]);

  const advance = useCallback(
    (direction: 1 | -1) => {
      const session = sessionRef.current;
      if (session?.hasPlaylist()) {
        userPausedRef.current = false;
        session.step(direction);
        if (targetVolume > 0) {
          wantPlayRef.current = true;
          session.setVolume(targetVolume);
          session.play();
          setPlayer((current) => ({ ...current, status: "playing" }));
        }
        return;
      }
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
    [enterFallback, playById, targetVolume],
  );
  advanceRef.current = advance;

  const pause = useCallback(() => {
    userPausedRef.current = true;
    wantPlayRef.current = false;
    stopFade();
    audioRef.current?.pause();
    sessionRef.current?.pause();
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
    if (sessionRef.current?.hasPlaylist()) {
      sessionRef.current.setVolume(targetVolume);
      sessionRef.current.play();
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
