import { describe, expect, it } from "vitest";

import { sceneLabel, sceneTagline } from "../src/domain/i18n";
import { contrastRatio } from "../src/theme/scenePalettes";
import { DEFAULT_SCENE_ID, resolveSceneId, SCENE_CATALOG, SCENE_IDS } from "../src/scenes/sceneCatalog";

describe("six unlocked 9:16 scenes", () => {
  it("ships exactly six free portrait scenes", () => {
    expect(SCENE_CATALOG).toHaveLength(6);
    expect(SCENE_IDS).toEqual([
      "atlantean-archive",
      "rainy-kyoto-alley",
      "midnight-night-train",
      "greenhouse-observatory",
      "sunset-rooftop-cafe",
      "snowy-alpine-hearth",
    ]);
    for (const scene of SCENE_CATALOG) {
      expect(scene.tier).toBe("free");
      expect(scene.assetType).toBe("static-image");
      expect(scene.mediaType).toBe("image");
      expect(scene.mobileWebAsset).toBe(`/scenes/mobile/${scene.id}.webp`);
    }
  });

  it("gives each scene its own WCAG AA accent palette", () => {
    const accents = SCENE_CATALOG.map((scene) => scene.theme.accent);
    expect(new Set(accents).size).toBe(6);
    expect(SCENE_CATALOG.map((scene) => scene.accentColor)).toEqual([
      "#38D9D9",
      "#FF6B4A",
      "#F2B866",
      "#6EE7A0",
      "#FF8E6E",
      "#F5A64B",
    ]);
    for (const scene of SCENE_CATALOG) {
      expect(scene.accentColor).toBe(scene.theme.accent);
      expect(scene.theme.onAccent).toBe("#1A1311");
      expect(contrastRatio(scene.theme.onAccent, scene.theme.accent)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(scene.theme.accent, "#1A1311")).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("labels and taglines every scene in English and Spanish", () => {
    const english = ["Atlantean Archive", "Rainy Kyoto Alley", "Midnight Night Train", "Greenhouse Observatory", "Sunset Rooftop Café", "Snowy Alpine Hearth"];
    const spanish = ["Archivo Atlante", "Callejón de Kioto", "Tren Nocturno", "Invernadero Estelar", "Azotea al Atardecer", "Cabaña Alpina"];
    SCENE_CATALOG.forEach((scene, index) => {
      expect(sceneLabel("en", scene.id)).toBe(english[index]);
      expect(sceneLabel("es", scene.id)).toBe(spanish[index]);
      expect(sceneTagline("en", scene.id)).toBeTruthy();
      expect(sceneTagline("es", scene.id)).toBeTruthy();
    });
  });
});

describe("scene persistence fallback", () => {
  it("defaults to the Atlantean Archive and resolves removed scene IDs", () => {
    expect(DEFAULT_SCENE_ID).toBe("atlantean-archive");
    expect(resolveSceneId(null)).toBe("atlantean-archive");
    for (const legacy of ["rainy-night-desk", "rainy-window-loop", "starlit-rooftop", "cozy-fireplace-study", "late-night-city-window"]) {
      expect(resolveSceneId(legacy)).toBe("atlantean-archive");
    }
    expect(resolveSceneId("snowy-alpine-hearth")).toBe("snowy-alpine-hearth");
  });
});
