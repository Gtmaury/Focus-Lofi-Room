import { describe, expect, it } from "vitest";

import type { SceneAsset } from "../src/domain/types";
import { resolveScenePlayback } from "../src/scenes/scenePlayback";
import { SCENE_THEMES } from "../src/scenes/sceneThemes";
import { contrastRatio, SCENE_PALETTES } from "../src/theme/scenePalettes";

const stillScene: SceneAsset = {
  id: "rainy-night-desk",
  name: "Rainy Night Desk",
  tagline: "Rain",
  tier: "free",
  assetType: "static-image",
  mediaType: "image",
  source: 1,
  accentColor: SCENE_PALETTES.amber.accent,
  theme: SCENE_PALETTES.amber,
};

const videoScene: SceneAsset = {
  ...stillScene,
  id: "rainy-window-loop",
  mediaType: "video",
  videoUrl: "/scenes/rainy-window-loop.mp4",
  videoSource: 2,
  cropScale: 1.08,
  posterImage: 1,
};

describe("scene theme palettes", () => {
  it("assigns a curated palette to every scene and keeps AA contrast on the accent", () => {
    const accents = new Set(Object.values(SCENE_THEMES).map((theme) => theme.accent));
    expect(accents.size).toBeGreaterThanOrEqual(3);
    expect(SCENE_THEMES["rainy-night-desk"]).toEqual(SCENE_PALETTES.amber);
    expect(SCENE_THEMES["late-night-city-window"].accent).toBe("#67C6FF");
    expect(SCENE_THEMES["cozy-fireplace-study"].accent).toBe("#F4978E");
    expect(SCENE_THEMES["starlit-rooftop"].accent).toBe("#7BD88F");

    for (const theme of Object.values(SCENE_THEMES)) {
      expect(theme.onAccent).toBe("#1A1311");
      expect(contrastRatio(theme.onAccent, theme.accent)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.accent, "#1A1311")).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("video scene playback", () => {
  it("keeps bundled still scenes on the poster image", () => {
    expect(resolveScenePlayback(stillScene).kind).toBe("image");
  });

  it("plays a video scene when online and falls back to the poster offline or after an error", () => {
    const playing = resolveScenePlayback(videoScene, { online: true });
    expect(playing.kind).toBe("video");
    if (playing.kind === "video") {
      expect(playing.videoUrl).toBe("/scenes/rainy-window-loop.mp4");
      expect(playing.cropScale).toBe(1.08);
    }

    expect(resolveScenePlayback(videoScene, { online: false }).kind).toBe("image");
    expect(resolveScenePlayback(videoScene, { online: true, failed: true }).kind).toBe("image");
  });
});
