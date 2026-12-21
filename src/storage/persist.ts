import { normalizeDisplayPrefs } from "@/domain/display";
import { normalizeMixerState } from "@/domain/mixer";
import { normalizeTasks } from "@/domain/tasks";
import type { DisplayPrefs } from "@/domain/display";
import type { AudioTrack, DailyTask, MixerState } from "@/domain/types";

import { readJson, writeJson, type KeyValueStore } from "./adapter";
import { STORAGE_KEYS } from "./keys";

export async function persistMixer(store: KeyValueStore, mixer: MixerState): Promise<void> {
  await writeJson(store, STORAGE_KEYS.mixer, mixer);
}

export async function loadMixer(store: KeyValueStore, tracks: AudioTrack[]): Promise<MixerState> {
  const raw = await readJson(store, STORAGE_KEYS.mixer, null);
  return normalizeMixerState(raw, tracks);
}

export async function persistTasks(store: KeyValueStore, tasks: DailyTask[]): Promise<void> {
  await writeJson(store, STORAGE_KEYS.tasks, tasks);
}

export async function loadTasks(store: KeyValueStore): Promise<DailyTask[]> {
  const raw = await readJson(store, STORAGE_KEYS.tasks, []);
  return normalizeTasks(raw);
}

export async function persistSceneId(store: KeyValueStore, sceneId: string): Promise<void> {
  await store.setItem(STORAGE_KEYS.sceneId, sceneId);
}

export async function loadSceneId(store: KeyValueStore): Promise<string | null> {
  return store.getItem(STORAGE_KEYS.sceneId);
}

export async function persistDisplayPrefs(store: KeyValueStore, prefs: DisplayPrefs): Promise<void> {
  await writeJson(store, STORAGE_KEYS.display, prefs);
}

export async function loadDisplayPrefs(store: KeyValueStore): Promise<DisplayPrefs> {
  const raw = await readJson(store, STORAGE_KEYS.display, null);
  return normalizeDisplayPrefs(raw);
}

export async function persistLocale(store: KeyValueStore, locale: string): Promise<void> {
  await store.setItem(STORAGE_KEYS.locale, locale);
}

export async function loadLocale(store: KeyValueStore): Promise<string | null> {
  return store.getItem(STORAGE_KEYS.locale);
}
