import type { SceneAsset } from "@/domain/types";
import { sceneLabel, sceneTagline } from "@/domain/i18n";
import { DEFAULT_SCENE_ID, resolveSceneId, SCENE_CATALOG } from "@/scenes/sceneCatalog";

const MOBILE_SOURCES: Record<string, number> = {
  "atlantean-archive": require("../../assets/scenes/mobile/atlantean-archive.webp"),
  "rainy-kyoto-alley": require("../../assets/scenes/mobile/rainy-kyoto-alley.webp"),
  "midnight-night-train": require("../../assets/scenes/mobile/midnight-night-train.webp"),
  "greenhouse-observatory": require("../../assets/scenes/mobile/greenhouse-observatory.webp"),
  "sunset-rooftop-cafe": require("../../assets/scenes/mobile/sunset-rooftop-cafe.webp"),
  "snowy-alpine-hearth": require("../../assets/scenes/mobile/snowy-alpine-hearth.webp"),
};

/**
 * Declarative scene registry.
 * Six unlocked 9:16 lo-fi rooms. Mobile portrait art lives in
 * assets/scenes/mobile/ (bundled) and public/scenes/mobile/ (web).
 */
export const SceneManifest: SceneAsset[] = SCENE_CATALOG.map((entry) => ({
  ...entry,
  name: sceneLabel("en", entry.id),
  tagline: sceneTagline("en", entry.id),
  source: MOBILE_SOURCES[entry.id],
  posterImage: MOBILE_SOURCES[entry.id],
  webAsset: entry.mobileWebAsset,
  mobileSource: MOBILE_SOURCES[entry.id],
}));

export { DEFAULT_SCENE_ID };

export function getSceneById(id: string | null | undefined): SceneAsset {
  const resolved = resolveSceneId(id);
  return SceneManifest.find((scene) => scene.id === resolved) ?? SceneManifest[0];
}
