import type { SceneAsset } from "@/domain/types";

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
    source: require("../../assets/scenes/rainy-night-desk.webp"),
    webAsset: "/scenes/rainy-night-desk.webp",
    accentColor: "#F0C36A",
  },
  {
    id: "cozy-fireplace-study",
    name: "Cozy Fireplace Study",
    tagline: "Brick glow, stacked books, and a slow evening.",
    tier: "free",
    assetType: "static-image",
    source: require("../../assets/scenes/cozy-fireplace-study.webp"),
    webAsset: "/scenes/cozy-fireplace-study.webp",
    accentColor: "#F0A35A",
  },
  {
    id: "late-night-city-window",
    name: "Late-Night City Window",
    tagline: "Skyline lights and a laptop still open.",
    tier: "free",
    assetType: "static-image",
    source: require("../../assets/scenes/late-night-city-window.webp"),
    webAsset: "/scenes/late-night-city-window.webp",
    accentColor: "#7EE0C8",
  },
  {
    id: "starlit-rooftop",
    name: "Starlit Rooftop",
    tagline: "A future Pro scene reserved for later unlocks.",
    tier: "pro",
    assetType: "static-image",
    source: require("../../assets/scenes/starlit-rooftop.webp"),
    webAsset: "/scenes/starlit-rooftop.webp",
    accentColor: "#C9B6FF",
  },
];

export const DEFAULT_SCENE_ID = SceneManifest[0].id;

export function getSceneById(id: string | null | undefined): SceneAsset {
  return SceneManifest.find((scene) => scene.id === id) ?? SceneManifest[0];
}
