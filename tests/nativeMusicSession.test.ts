import type { AudioSource } from "expo-audio";
import { describe, expect, it, vi } from "vitest";

import {
  createNativeMusicSession,
  LOCK_SCREEN_OPTIONS,
  type MusicPlaylist,
  type MusicSessionEvent,
} from "../src/audio/nativeMusicSession";

class FakePlaylist implements MusicPlaylist {
  loop: "none" | "single" | "all" = "none";
  volume = 1;
  currentIndex = 0;
  currentStatus = { playing: false, isBuffering: false };
  sources: string[];
  destroyed = false;
  private listener: (() => void) | null = null;
  setActiveForLockScreen = vi.fn();
  updateLockScreenMetadata = vi.fn();
  play = vi.fn(() => this.status(true));
  pause = vi.fn(() => this.status(false));
  destroy = vi.fn(() => {
    this.destroyed = true;
  });

  constructor(sources: AudioSource[]) {
    this.sources = sources.map(String);
  }

  get current() {
    return this.sources[this.currentIndex];
  }
  next() {
    this.skipTo((this.currentIndex + 1) % this.sources.length);
  }
  previous() {
    this.skipTo((this.currentIndex + this.sources.length - 1) % this.sources.length);
  }
  skipTo(index: number) {
    this.currentIndex = index;
    this.emit();
  }
  add(source: AudioSource) {
    this.sources.push(String(source));
  }
  remove(index: number) {
    this.sources.splice(index, 1);
    if (index < this.currentIndex) this.currentIndex -= 1;
  }
  addListener(_event: "playlistStatusUpdate", listener: () => void) {
    this.listener = listener;
    return { remove: () => (this.listener = null) };
  }
  /** What the native player does when a track ends and the app has not asked for anything. */
  finishTrack() {
    if (!this.currentStatus.playing) return;
    if (this.loop !== "single") this.next();
    else this.emit();
  }
  status(playing: boolean, isBuffering = false) {
    this.currentStatus = { playing, isBuffering };
    this.emit();
  }
  emit() {
    this.listener?.();
  }
}

function setup(queue = ["a", "b", "c", "d"]) {
  const playlists: FakePlaylist[] = [];
  const events: MusicSessionEvent[] = [];
  const session = createNativeMusicSession({
    createPlaylist: (sources) => {
      const playlist = new FakePlaylist(sources);
      playlists.push(playlist);
      return playlist;
    },
    sourceFor: (id) => id,
    metadataFor: (id) => ({ title: `Title ${id}`, artist: "Focus Lofi" }),
    onEvent: (event) => events.push(event),
  });
  session.setQueue(queue, queue[0]);
  return { session, events, playlists, playlist: () => playlists[playlists.length - 1] };
}

describe("native playlist auto-advance", () => {
  it("never loops a single track, advances by itself and wraps after the last one", () => {
    const { session, events, playlist } = setup();
    session.play();
    expect(playlist().loop).toBe("all");

    const heard = [session.currentId()];
    for (let i = 0; i < 4; i += 1) {
      playlist().finishTrack();
      heard.push(session.currentId());
    }
    expect(heard).toEqual(["a", "b", "c", "d", "a"]);
    expect(events.filter((event) => event.type === "track").map((event) => (event as { trackId: string }).trackId)).toEqual([
      "b",
      "c",
      "d",
      "a",
    ]);
  });

  it("does not advance while paused", () => {
    const { session, playlist } = setup();
    session.play();
    session.pause();
    playlist().finishTrack();
    expect(session.currentId()).toBe("a");
  });

  it("follows the queue order it is given, so Shuffle applies to auto-advance", () => {
    const { session, playlist } = setup();
    session.play();
    session.setQueue(["c", "a", "d", "b"], "a");
    expect(playlist().current).toBe("a");
    playlist().finishTrack();
    expect(session.currentId()).toBe("d");
  });

  it("reorders without recreating the player or restarting the current track", () => {
    const { session, playlists, playlist } = setup();
    session.play();
    playlist().next();
    session.setQueue(["d", "b", "c", "a"], "b");
    expect(playlists).toHaveLength(1);
    expect(playlist().current).toBe("b");
    expect(playlist().sources).toEqual(["b", "c", "a", "d"]);
    expect(playlist().play).toHaveBeenCalledTimes(1);
  });

  it("selects and steps through tracks", () => {
    const { session, playlist } = setup();
    session.select("c");
    expect(playlist().current).toBe("c");
    session.step(1);
    expect(session.currentId()).toBe("d");
    session.step(-1);
    expect(session.currentId()).toBe("c");
  });
});

describe("music owns the media session", () => {
  it("activates lock screen controls with the track title and Next/Previous", () => {
    const { session, playlist } = setup();
    expect(playlist().setActiveForLockScreen).not.toHaveBeenCalled();
    session.play();
    expect(playlist().setActiveForLockScreen).toHaveBeenCalledWith(
      true,
      { title: "Title a", artist: "Focus Lofi" },
      LOCK_SCREEN_OPTIONS,
    );
    expect(LOCK_SCREEN_OPTIONS).toMatchObject({ showNextTrack: true, showPreviousTrack: true });
  });

  it("updates the notification title on auto-advance and manual skips", () => {
    const { session, playlist } = setup();
    session.play();
    playlist().finishTrack();
    expect(playlist().updateLockScreenMetadata).toHaveBeenLastCalledWith({ title: "Title b", artist: "Focus Lofi" });
    session.step(-1);
    expect(playlist().updateLockScreenMetadata).toHaveBeenLastCalledWith({ title: "Title a", artist: "Focus Lofi" });
  });

  it("releases the notification when music is switched off and takes it back on the next play", () => {
    const { session, playlist } = setup();
    session.play();
    session.stop();
    expect(playlist().pause).toHaveBeenCalled();
    expect(playlist().setActiveForLockScreen).toHaveBeenLastCalledWith(false);
    session.play();
    expect(playlist().setActiveForLockScreen).toHaveBeenCalledTimes(3);
  });

  it("releases everything on dispose", () => {
    const { session, playlist } = setup();
    session.play();
    session.dispose();
    expect(playlist().setActiveForLockScreen).toHaveBeenLastCalledWith(false);
    expect(playlist().destroyed).toBe(true);
    expect(session.hasPlaylist()).toBe(false);
  });
});

describe("notification and audio focus changes reach the app", () => {
  const playing = (events: MusicSessionEvent[]) =>
    events.filter((event) => event.type === "playing").map((event) => (event as { playing: boolean }).playing);

  it("reports Pause and Play pressed outside the app", () => {
    const { session, events, playlist } = setup();
    session.play();
    playlist().status(false);
    playlist().status(true);
    expect(playing(events)).toEqual([false, true]);
  });

  it("does not report its own pause, or buffering between tracks, as an external pause", () => {
    const { session, events, playlist } = setup();
    session.play();
    playlist().status(false, true);
    playlist().status(true);
    session.pause();
    expect(playing(events)).toEqual([]);
  });

  it("ignores the not-yet-playing status before the first buffer", () => {
    const { session, events, playlist } = setup();
    playlist().play.mockImplementationOnce(() => playlist().status(false));
    session.play();
    expect(playing(events)).toEqual([]);
  });
});
