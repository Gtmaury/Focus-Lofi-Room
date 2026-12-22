import type { SceneAsset } from "@/domain/types";
import { SCENE_THEMES } from "@/scenes/sceneThemes";

/**
 * Declarative scene registry.
 * To add a scene: drop a file in assets/scenes/, copy it to public/scenes/,
 * and append one entry here. UI reads this list directly — no picker edits.
 */
export const SceneManifest: SceneAsset[] = [
  {
    id: "rainy-night-desk",
    name: "Rainy Night Desk",
    tagline: "Rain on the glass, lamp light, and a quiet monitor.",
    tier: "free",
    assetType: "static-image",
    mediaType: "image",
    source: require("../../assets/scenes/rainy-night-desk.webp"),
    posterImage: require("../../assets/scenes/rainy-night-desk.webp"),
    webAsset: "/scenes/rainy-night-desk.webp",
    accentColor: SCENE_THEMES["rainy-night-desk"].accent,
    theme: SCENE_THEMES["rainy-night-desk"],
  },
  {
    id: "cozy-fireplace-study",
    name: "Cozy Fireplace Study",
    tagline: "Brick glow, stacked books, and a slow evening.",
    tier: "free",
    assetType: "static-image",
    mediaType: "image",
    source: require("../../assets/scenes/cozy-fireplace-study.webp"),
    posterImage: require("../../assets/scenes/cozy-fireplace-study.webp"),
    webAsset: "/scenes/cozy-fireplace-study.webp",
    accentColor: SCENE_THEMES["cozy-fireplace-study"].accent,
    theme: SCENE_THEMES["cozy-fireplace-study"],
  },
  {
    id: "late-night-city-window",
    name: "Late-Night City Window",
    tagline: "Skyline lights and a laptop still open.",
    tier: "free",
    assetType: "static-image",
    mediaType: "image",
    source: require("../../assets/scenes/late-night-city-window.webp"),
    posterImage: require("../../assets/scenes/late-night-city-window.webp"),
    webAsset: "/scenes/late-night-city-window.webp",
    accentColor: SCENE_THEMES["late-night-city-window"].accent,
    theme: SCENE_THEMES["late-night-city-window"],
  },
  {
    id: "rainy-window-loop",
    name: "Rainy Window Loop",
    tagline: "A looping rain window with the still frame as fallback.",
    tier: "free",
    assetType: "static-image",
    mediaType: "video",
    source: require("../../assets/scenes/rainy-night-desk.webp"),
    posterImage: require("../../assets/scenes/rainy-night-desk.webp"),
    webAsset: "/scenes/rainy-night-desk.webp",
    videoUrl: "/scenes/rainy-window-loop.mp4",
    videoSource: require("../../assets/scenes/rainy-window-loop.mp4"),
    cropScale: 1.08,
    accentColor: SCENE_THEMES["rainy-window-loop"].accent,
    theme: SCENE_THEMES["rainy-window-loop"],
  },
  {
    id: "starlit-rooftop",
    name: "Starlit Rooftop",
    tagline: "A future Pro scene reserved for later unlocks.",
    tier: "pro",
    assetType: "static-image",
    mediaType: "image",
    source: require("../../assets/scenes/starlit-rooftop.webp"),
    posterImage: require("../../assets/scenes/starlit-rooftop.webp"),
    webAsset: "/scenes/starlit-rooftop.webp",
    accentColor: SCENE_THEMES["starlit-rooftop"].accent,
    theme: SCENE_THEMES["starlit-rooftop"],
  },
];

export const DEFAULT_SCENE_ID = SceneManifest[0].id;

export function getSceneById(id: string | null | undefined): SceneAsset {
  return SceneManifest.find((scene) => scene.id === id) ?? SceneManifest[0];
}
