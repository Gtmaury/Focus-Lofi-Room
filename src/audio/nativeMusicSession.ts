import type { AudioLockScreenOptions, AudioMetadata, AudioSource } from "expo-audio";

/** The slice of expo-audio's `AudioPlaylist` the music session drives. */
export interface MusicPlaylist {
  loop: "none" | "single" | "all";
  volume: number;
  readonly currentIndex: number;
  readonly currentStatus: { playing: boolean; isBuffering: boolean };
  play(): void;
  pause(): void;
  next(): void;
  previous(): void;
  skipTo(index: number): void;
  add(source: AudioSource): void;
  remove(index: number): void;
  setActiveForLockScreen(active: boolean, metadata?: AudioMetadata, options?: AudioLockScreenOptions): void;
  updateLockScreenMetadata(metadata: AudioMetadata): void;
  addListener(event: "playlistStatusUpdate", listener: () => void): { remove: () => void };
  destroy(): void;
}

export type MusicSessionEvent = { type: "track"; trackId: string } | { type: "playing"; playing: boolean };

export const LOCK_SCREEN_OPTIONS: AudioLockScreenOptions = {
  showNextTrack: true,
  showPreviousTrack: true,
  showSeekForward: false,
  showSeekBackward: false,
};

type Deps = {
  createPlaylist: (sources: AudioSource[]) => MusicPlaylist;
  sourceFor: (trackId: string) => AudioSource;
  metadataFor: (trackId: string) => AudioMetadata;
  onEvent: (event: MusicSessionEvent) => void;
};

function rotate(ids: string[], first: string): string[] {
  const index = ids.indexOf(first);
  return index <= 0 ? [...ids] : [...ids.slice(index), ...ids.slice(0, index)];
}

/**
 * Music playback on Android/iOS. A native playlist advances and wraps by itself, so tracks keep
 * changing with the screen off, and it is the only expo-audio object whose notification gets
 * working Next/Previous buttons. It is also the only player that ever owns the media session.
 */
export function createNativeMusicSession({ createPlaylist, sourceFor, metadataFor, onEvent }: Deps) {
  let playlist: MusicPlaylist | null = null;
  let subscription: { remove: () => void } | null = null;
  let order: string[] = [];
  let reportedId: string | null = null;
  let onLockScreen = false;
  // `wanted` is our intent; `heard` guards against reading the pre-buffering "not playing" as a pause.
  let wanted = false;
  let heard = false;

  const currentId = () => (playlist ? order[playlist.currentIndex] ?? null : null);

  function reportTrack() {
    const id = currentId();
    if (!id || id === reportedId) return;
    reportedId = id;
    // Updated here rather than from React so the notification title follows while backgrounded.
    if (onLockScreen) playlist?.updateLockScreenMetadata(metadataFor(id));
    onEvent({ type: "track", trackId: id });
  }

  function handleStatus() {
    if (!playlist) return;
    reportTrack();
    const { playing, isBuffering } = playlist.currentStatus;
    if (isBuffering) return;
    if (playing) {
      heard = true;
      if (!wanted) {
        wanted = true;
        onEvent({ type: "playing", playing: true });
      }
    } else if (wanted && heard) {
      wanted = false;
      onEvent({ type: "playing", playing: false });
    }
  }

  function pause() {
    wanted = false;
    playlist?.pause();
  }

  function stop() {
    pause();
    if (onLockScreen) {
      playlist?.setActiveForLockScreen(false);
      onLockScreen = false;
    }
  }

  function dispose() {
    stop();
    subscription?.remove();
    subscription = null;
    playlist?.destroy();
    playlist = null;
    order = [];
    reportedId = null;
  }

  return {
    hasPlaylist: () => playlist !== null,
    currentId,
    /** Keeps the native playlist in queue order without interrupting the current track. */
    setQueue(queue: string[], preferredId: string | null) {
      if (!queue.length) return;
      const playingId = currentId() ?? preferredId;
      const anchor = playingId && queue.includes(playingId) ? playingId : queue[0];
      const target = rotate(queue, anchor);
      if (playlist && currentId() !== anchor) dispose();
      if (!playlist) {
        order = target;
        reportedId = order[0];
        playlist = createPlaylist(order.map(sourceFor));
        playlist.loop = "all";
        subscription = playlist.addListener("playlistStatusUpdate", handleStatus);
        return;
      }
      if (rotate(order, anchor).join("\n") === target.join("\n")) return;
      const keep = playlist.currentIndex;
      for (let index = order.length - 1; index >= 0; index -= 1) {
        if (index !== keep) playlist.remove(index);
      }
      target.slice(1).forEach((id) => playlist?.add(sourceFor(id)));
      order = target;
    },
    select(trackId: string) {
      const index = order.indexOf(trackId);
      if (!playlist || index < 0 || index === playlist.currentIndex) return;
      playlist.skipTo(index);
      reportTrack();
    },
    play() {
      const id = currentId();
      if (!playlist || !id) return;
      wanted = true;
      heard = false;
      playlist.play();
      if (onLockScreen) {
        playlist.updateLockScreenMetadata(metadataFor(id));
      } else {
        playlist.setActiveForLockScreen(true, metadataFor(id), LOCK_SCREEN_OPTIONS);
        onLockScreen = true;
      }
    },
    step(direction: 1 | -1) {
      if (!playlist) return;
      if (direction === 1) playlist.next();
      else playlist.previous();
      reportTrack();
    },
    setVolume(volume: number) {
      if (playlist) playlist.volume = volume;
    },
    pause,
    /** Music is off: stop playing and drop the media notification. */
    stop,
    dispose,
  };
}

export type NativeMusicSession = ReturnType<typeof createNativeMusicSession>;
