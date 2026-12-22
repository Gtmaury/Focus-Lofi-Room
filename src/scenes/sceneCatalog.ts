import type { SceneTheme } from "@/theme/scenePalettes";
import { SCENE_THEMES } from "@/scenes/sceneThemes";

export const SCENE_IDS = [
  "atlantean-archive",
  "rainy-kyoto-alley",
  "midnight-night-train",
  "greenhouse-observatory",
  "sunset-rooftop-cafe",
  "snowy-alpine-hearth",
] as const;

export type SceneId = (typeof SCENE_IDS)[number];

export const DEFAULT_SCENE_ID: SceneId = "atlantean-archive";

export type SceneCatalogEntry = {
  id: SceneId;
  tier: "free";
  assetType: "static-image";
  mediaType: "image";
  accentColor: string;
  theme: SceneTheme;
  mobileWebAsset: string;
};

/** Pure scene data with no bundled assets, safe to import from tests. */
export const SCENE_CATALOG: SceneCatalogEntry[] = SCENE_IDS.map((id) => ({
  id,
  tier: "free",
  assetType: "static-image",
  mediaType: "image",
  accentColor: SCENE_THEMES[id].accent,
  theme: SCENE_THEMES[id],
  mobileWebAsset: `/scenes/mobile/${id}.webp`,
}));

export function isSceneId(value: unknown): value is SceneId {
  return typeof value === "string" && (SCENE_IDS as readonly string[]).includes(value);
}

/** Removed or unknown stored IDs fall back to the default room. */
export function resolveSceneId(id: string | null | undefined): SceneId {
  return isSceneId(id) ? id : DEFAULT_SCENE_ID;
}

export function catalogEntry(id: string | null | undefined): SceneCatalogEntry {
  const resolved = resolveSceneId(id);
  return SCENE_CATALOG.find((scene) => scene.id === resolved) ?? SCENE_CATALOG[0];
}
