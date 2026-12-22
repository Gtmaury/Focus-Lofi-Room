import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { AudioTrackManifest } from "@/audio/AudioTrackManifest";
import {
  DEFAULT_DISPLAY_PREFS,
  normalizeDisplayPrefs,
  toggleCrt,
  toggleScanlines,
  type DisplayPrefs,
} from "@/domain/display";
import {
  detectDefaultLocale,
  normalizeLocale,
  translate,
  type I18nKey,
  type Locale,
} from "@/domain/i18n";
import { createEntitlementState, canUseScene, isSceneLocked } from "@/domain/entitlements";
import { createDefaultMixerState, normalizeMixerState, setMasterMuted, setTrackEnabled, setTrackVolume } from "@/domain/mixer";
import { addTask, clearCompleted, deleteTask, editTask, normalizeTasks, toggleTask } from "@/domain/tasks";
import {
  applyCustomDurations,
  applyPreset,
  createTimerState,
  hydrateTimer,
  pauseTimer,
  remainingMsAt,
  resetTimer,
  skipPhase,
  startTimer,
  tickTimer,
} from "@/domain/timer";
import type { AudioTrackId, DailyTask, EntitlementState, MixerState, SceneAsset, TimerPreset, TimerState } from "@/domain/types";
import { useMixerEngine } from "@/hooks/useMixerEngine";
import { useMusicPlayer } from "@/hooks/useMusicPlayer";
import type { MusicPlayerState, Track } from "@/types/audio";
import { notifyPhaseComplete, requestNotificationPermission } from "@/notifications/pomodoroNotifications";
import { DEFAULT_SCENE_ID, getSceneById, SceneManifest } from "@/scenes/SceneManifest";
import { readJson, writeJson } from "@/storage/adapter";
import { STORAGE_KEYS } from "@/storage/keys";
import { platformStore } from "@/storage/platformStore";
import { getTipConfig } from "@/tips/tipConfig";

interface FocusRoomContextValue {
  hydrated: boolean;
  scene: SceneAsset;
  scenes: SceneAsset[];
  selectScene: (id: string) => void;
  lockedSceneMessage: string | null;
  timer: TimerState;
  displayMs: number;
  start: () => void;
  pause: () => void;
  reset: () => void;
  skip: () => void;
  setPreset: (preset: TimerPreset) => void;
  setCustomDurations: (focusMinutes: number, breakMinutes: number) => void;
  mixer: MixerState;
  toggleTrack: (id: AudioTrackId) => void;
  changeVolume: (id: AudioTrackId, volume: number) => void;
  toggleMute: () => void;
  tasks: DailyTask[];
  addDailyTask: (text: string) => void;
  toggleDailyTask: (id: string) => void;
  editDailyTask: (id: string, text: string) => void;
  deleteDailyTask: (id: string) => void;
  clearCompletedTasks: () => void;
  entitlements: EntitlementState;
  tipConfig: ReturnType<typeof getTipConfig>;
  display: DisplayPrefs;
  toggleCrtPref: () => void;
  toggleScanlinesPref: () => void;
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: I18nKey) => string;
  music: MusicPlayerState;
  currentTrack: Track | null;
  trackCount: number;
  toggleMusic: () => void;
  nextTrack: () => void;
  previousTrack: () => void;
  toggleShuffle: () => void;
}

const FocusRoomContext = createContext<FocusRoomContextValue | null>(null);

export function FocusRoomProvider({ children }: { children: ReactNode }) {
  const entitlements = useMemo(() => createEntitlementState("free", "local-default"), []);
  const tipConfig = useMemo(() => getTipConfig(), []);
  const [hydrated, setHydrated] = useState(false);
  const [sceneId, setSceneId] = useState(DEFAULT_SCENE_ID);
  const [lockedSceneMessage, setLockedSceneMessage] = useState<string | null>(null);
  const [timer, setTimer] = useState<TimerState>(() => createTimerState());
  const [now, setNow] = useState(() => Date.now());
  const [mixer, setMixer] = useState<MixerState>(() => createDefaultMixerState(AudioTrackManifest));
  const [tasks, setTasks] = useState<DailyTask[]>([]);
  const [display, setDisplay] = useState<DisplayPrefs>(DEFAULT_DISPLAY_PREFS);
  const [locale, setLocaleState] = useState<Locale>("en");
  const timerRef = useRef(timer);
  timerRef.current = timer;

  const { playChime } = useMixerEngine(mixer);
  const musicPlayer = useMusicPlayer(mixer);

  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      const [storedScene, storedMixer, storedTimer, storedTasks, storedDisplay, storedLocale] = await Promise.all([
        platformStore.getItem(STORAGE_KEYS.sceneId),
        readJson(platformStore, STORAGE_KEYS.mixer, null),
        readJson<TimerState | null>(platformStore, STORAGE_KEYS.timer, null),
        readJson(platformStore, STORAGE_KEYS.tasks, []),
        readJson(platformStore, STORAGE_KEYS.display, null),
        platformStore.getItem(STORAGE_KEYS.locale),
      ]);
      if (cancelled) return;
      if (storedScene) setSceneId(storedScene);
      setMixer(normalizeMixerState(storedMixer, AudioTrackManifest));
      if (storedTimer) {
        const restored = hydrateTimer(createTimerState(storedTimer), Date.now());
        setTimer(restored.state);
      }
      setTasks(normalizeTasks(storedTasks));
      setDisplay(normalizeDisplayPrefs(storedDisplay));
      const fallback = detectDefaultLocale(typeof navigator !== "undefined" ? navigator.language : null);
      setLocaleState(normalizeLocale(storedLocale, fallback));
      setHydrated(true);
    }
    void hydrate();
    void requestNotificationPermission().catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    void platformStore.setItem(STORAGE_KEYS.sceneId, sceneId);
  }, [hydrated, sceneId]);

  useEffect(() => {
    if (!hydrated) return;
    void writeJson(platformStore, STORAGE_KEYS.mixer, mixer);
  }, [hydrated, mixer]);

  useEffect(() => {
    if (!hydrated) return;
    void writeJson(platformStore, STORAGE_KEYS.timer, timer);
  }, [hydrated, timer]);

  useEffect(() => {
    if (!hydrated) return;
    void writeJson(platformStore, STORAGE_KEYS.tasks, tasks);
  }, [hydrated, tasks]);

  useEffect(() => {
    if (!hydrated) return;
    void writeJson(platformStore, STORAGE_KEYS.display, display);
  }, [hydrated, display]);

  useEffect(() => {
    if (!hydrated) return;
    void platformStore.setItem(STORAGE_KEYS.locale, locale);
  }, [hydrated, locale]);

  useEffect(() => {
    const id = setInterval(() => {
      const currentNow = Date.now();
      setNow(currentNow);
      const result = tickTimer(timerRef.current, currentNow);
      if (result.completed && result.completedPhase) {
        setTimer(result.state);
        void playChime();
        void notifyPhaseComplete(result.completedPhase).catch(() => undefined);
      } else if (result.state.remainingMs !== timerRef.current.remainingMs) {
        setTimer(result.state);
      }
    }, 250);
    return () => clearInterval(id);
  }, [playChime]);

  const scene = getSceneById(sceneId);

  const selectScene = useCallback(
    (id: string) => {
      const next = getSceneById(id);
      if (!canUseScene(entitlements, next)) {
        setLockedSceneMessage(`${next.name} ${translate(locale, "lockedScene")}`);
        return;
      }
      setLockedSceneMessage(null);
      setSceneId(next.id);
    },
    [entitlements, locale],
  );

  const value: FocusRoomContextValue = {
    hydrated,
    scene: canUseScene(entitlements, scene) ? scene : getSceneById(DEFAULT_SCENE_ID),
    scenes: SceneManifest,
    selectScene,
    lockedSceneMessage,
    timer,
    displayMs: remainingMsAt(timer, now),
    start: () => setTimer((current) => startTimer(current, Date.now())),
    pause: () => setTimer((current) => pauseTimer(current, Date.now())),
    reset: () => setTimer((current) => resetTimer(current)),
    skip: () => setTimer((current) => skipPhase(current)),
    setPreset: (preset) => setTimer((current) => applyPreset(current, preset)),
    setCustomDurations: (focusMinutes, breakMinutes) =>
      setTimer((current) => applyCustomDurations(current, focusMinutes, breakMinutes)),
    mixer,
    toggleTrack: (id) => setMixer((current) => setTrackEnabled(current, id, !current.tracks[id].enabled)),
    changeVolume: (id, volume) => setMixer((current) => setTrackVolume(current, id, volume)),
    toggleMute: () => setMixer((current) => setMasterMuted(current, !current.masterMuted)),
    tasks,
    addDailyTask: (text) => setTasks((current) => addTask(current, text)),
    toggleDailyTask: (id) => setTasks((current) => toggleTask(current, id)),
    editDailyTask: (id, text) => setTasks((current) => editTask(current, id, text)),
    deleteDailyTask: (id) => setTasks((current) => deleteTask(current, id)),
    clearCompletedTasks: () => setTasks((current) => clearCompleted(current)),
    entitlements,
    tipConfig,
    display,
    toggleCrtPref: () => setDisplay((current) => toggleCrt(current)),
    toggleScanlinesPref: () => setDisplay((current) => toggleScanlines(current)),
    locale,
    setLocale: setLocaleState,
    t: (key) => translate(locale, key),
    music: musicPlayer.music,
    currentTrack: musicPlayer.currentTrack,
    trackCount: musicPlayer.trackCount,
    toggleMusic: musicPlayer.togglePlay,
    nextTrack: musicPlayer.next,
    previousTrack: musicPlayer.previous,
    toggleShuffle: musicPlayer.toggleShuffle,
  };

  return <FocusRoomContext.Provider value={value}>{children}</FocusRoomContext.Provider>;
}

export function useFocusRoom(): FocusRoomContextValue {
  const ctx = useContext(FocusRoomContext);
  if (!ctx) throw new Error("useFocusRoom must be used within FocusRoomProvider");
  return ctx;
}

export { isSceneLocked };
