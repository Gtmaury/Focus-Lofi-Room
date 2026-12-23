import { describe, expect, it, vi } from "vitest";

import { sceneLabel, sceneShortLabel, sceneTagline } from "../src/domain/i18n";
import { artRect, motionBox, SCENE_MOTION, sceneParticles } from "../src/scenes/sceneMotion";
import { contrastRatio } from "../src/theme/scenePalettes";
import { DEFAULT_SCENE_ID, resolveSceneId, SCENE_CATALOG, SCENE_IDS } from "../src/scenes/sceneCatalog";
import { createSceneTransition, SCENE_FADE_MS, type SceneTransitionState } from "../src/scenes/sceneTransition";
import { ART_ASPECT, frameScene } from "../src/domain/sceneFraming";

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

describe("scene cross-fade", () => {
  type Scene = { id: string };

  function setup() {
    const frames: Array<() => void> = [];
    const states: SceneTransitionState<Scene>[] = [];
    const transition = createSceneTransition<Scene>({ id: "a" }, (state) => states.push(state), {
      frame: (callback) => {
        frames.push(callback);
        return () => frames.splice(frames.indexOf(callback), 1);
      },
      delay: (callback, ms) => {
        const timer = setTimeout(callback, ms);
        return () => clearTimeout(timer);
      },
    });
    return { transition, states, runFrames: () => frames.splice(0).forEach((frame) => frame()), last: () => states[states.length - 1] };
  }

  it("reaches full visibility and drops the previous scene within 500 ms", () => {
    vi.useFakeTimers();
    const { transition, runFrames, last } = setup();
    transition.show({ id: "b" }, false);
    expect(last()).toEqual({ current: { id: "b" }, previous: { id: "a" }, visible: false });
    runFrames();
    expect(last().visible).toBe(true);
    vi.advanceTimersByTime(500);
    expect(last()).toEqual({ current: { id: "b" }, previous: null, visible: true });
    expect(SCENE_FADE_MS).toBeLessThanOrEqual(500);
    vi.useRealTimers();
  });

  it("is still visible when no animation frame is ever delivered", () => {
    vi.useFakeTimers();
    const { transition, last } = setup();
    transition.show({ id: "b" }, false);
    transition.show({ id: "b" }, false);
    vi.advanceTimersByTime(500);
    expect(last()).toEqual({ current: { id: "b" }, previous: null, visible: true });
    vi.useRealTimers();
  });

  it("lands on the latest scene when switched mid-fade", () => {
    vi.useFakeTimers();
    const { transition, runFrames, last } = setup();
    transition.show({ id: "b" }, false);
    transition.show({ id: "c" }, false);
    runFrames();
    vi.advanceTimersByTime(500);
    expect(last()).toEqual({ current: { id: "c" }, previous: null, visible: true });
    vi.useRealTimers();
  });

  it("swaps immediately with reduced motion", () => {
    const { transition, last } = setup();
    transition.show({ id: "b" }, true);
    expect(last()).toEqual({ current: { id: "b" }, previous: null, visible: true });
  });
});

describe("wallpaper framing", () => {
  it.each([
    [360, 780],
    [412, 915],
    [1080, 2340],
  ])("keeps the full art width on a tall %i x %i screen", (width, height) => {
    const frame = frameScene(width, height);
    expect(frame).toMatchObject({ mode: "fit-width", width });
    if (frame.mode !== "fit-width") return;
    expect(frame.width / frame.height).toBeCloseTo(ART_ASPECT);
    expect(frame.top).toBeGreaterThan(0);
  });

  it.each([
    [1280, 800],
    [360, 640],
    [768, 1024],
    [0, 0],
  ])("keeps full-bleed cover at %i x %i", (width, height) => {
    expect(frameScene(width, height)).toEqual({ mode: "cover" });
  });
});

describe("per-scene ambient motion", () => {
  it("gives every scene its own kind within the particle budget", () => {
    expect(SCENE_IDS.map((id) => SCENE_MOTION[id].kind)).toEqual(["bubbles", "rain", "light-streaks", "sunbeams", "embers", "snow"]);
    for (const id of SCENE_IDS) {
      const { density, region } = SCENE_MOTION[id];
      // Two scenes overlap during a cross-fade, so half of the 40 particle budget each.
      expect(density).toBeLessThanOrEqual(20);
      expect(region.x + region.width).toBeLessThanOrEqual(1);
      expect(region.y + region.height).toBeLessThanOrEqual(1);
    }
  });

  it("spreads particles the same way on every render", () => {
    const particles = sceneParticles(20);
    expect(particles).toEqual(sceneParticles(20));
    expect(particles).toHaveLength(20);
    for (const { x, y, size, phase } of particles) {
      for (const value of [x, y, size, phase]) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThan(1);
      }
    }
  });

  it.each([
    [360, 780],
    [412, 915],
    [360, 640],
    [1280, 800],
  ])("keeps every scene's motion on screen at %i x %i", (width, height) => {
    const stage = { width, height };
    const art = artRect(stage, frameScene(width, height), 0.48);
    expect(art.width / art.height).toBeCloseTo(ART_ASPECT);
    for (const id of SCENE_IDS) {
      const box = motionBox(SCENE_MOTION[id].region, art, stage);
      expect(box.width).toBeGreaterThan(40);
      expect(box.height).toBeGreaterThan(40);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y + box.height).toBeLessThanOrEqual(height);
    }
  });

  it("has a short picker name for every scene in both languages", () => {
    for (const id of SCENE_IDS) {
      for (const locale of ["en", "es"] as const) {
        expect(sceneShortLabel(locale, id)).not.toBe(id);
        expect(sceneShortLabel(locale, id).length).toBeLessThanOrEqual(13);
      }
    }
  });
});
