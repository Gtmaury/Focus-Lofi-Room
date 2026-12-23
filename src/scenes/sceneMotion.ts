import { ART_ASPECT, type SceneFrame } from "@/domain/sceneFraming";
import type { SceneId } from "@/scenes/sceneCatalog";

export type AmbientMotionKind = "bubbles" | "rain" | "light-streaks" | "sunbeams" | "embers" | "snow";

export type Rect = { x: number; y: number; width: number; height: number };

export type SceneMotion = {
  kind: AmbientMotionKind;
  tint: string;
  /** Particle count, at most 20 so a cross-fade between two scenes stays within 40. */
  density: number;
  /** The window or water the motion belongs to, as fractions of the 9:16 art. */
  region: Rect;
};

export const SCENE_MOTION: Record<SceneId, SceneMotion> = {
  "atlantean-archive": { kind: "bubbles", tint: "#BDF6FF", density: 14, region: { x: 0.12, y: 0.04, width: 0.66, height: 0.6 } },
  "rainy-kyoto-alley": { kind: "rain", tint: "#C9D8FF", density: 20, region: { x: 0.21, y: 0.03, width: 0.65, height: 0.49 } },
  "midnight-night-train": { kind: "light-streaks", tint: "#FFD99A", density: 9, region: { x: 0.3, y: 0.05, width: 0.64, height: 0.36 } },
  "greenhouse-observatory": { kind: "sunbeams", tint: "#FFF1C4", density: 4, region: { x: 0.08, y: 0, width: 0.84, height: 0.62 } },
  "sunset-rooftop-cafe": { kind: "embers", tint: "#FFD27A", density: 14, region: { x: 0.18, y: 0.3, width: 0.64, height: 0.52 } },
  "snowy-alpine-hearth": { kind: "snow", tint: "#F4F8FF", density: 18, region: { x: 0.43, y: 0.09, width: 0.43, height: 0.37 } },
};

export type Particle = {
  /** Position across the box, 0 to 1. */
  x: number;
  y: number;
  /** 0 to 1, scales the particle between its smallest and largest size. */
  size: number;
  phase: number;
  clock: 0 | 1;
};

/** Low-discrepancy spread: stable between renders, with no clumps and no random numbers. */
const spread = (index: number, step: number) => (0.5 + index * step) % 1;

export function sceneParticles(count: number): Particle[] {
  return Array.from({ length: count }, (_, index) => ({
    x: spread(index, 0.618034),
    y: spread(index, 0.754877),
    size: spread(index, 0.569840),
    phase: spread(index, 0.381966),
    clock: (index % 2) as 0 | 1,
  }));
}

/** Where the 9:16 art lands inside the stage; `coverY` is the vertical object position when cropped. */
export function artRect(stage: { width: number; height: number }, frame: SceneFrame, coverY: number): Rect {
  if (frame.mode === "fit-width") return { x: 0, y: frame.top, width: frame.width, height: frame.height };
  const width = Math.max(stage.width, stage.height * ART_ASPECT);
  const height = width / ART_ASPECT;
  return { x: (stage.width - width) / 2, y: (stage.height - height) * coverY, width, height };
}

/** The part of a motion region that is on screen, so a cropped desktop view keeps the same density. */
export function motionBox(region: Rect, art: Rect, stage: { width: number; height: number }): Rect {
  const left = Math.max(0, art.x + region.x * art.width);
  const top = Math.max(0, art.y + region.y * art.height);
  const right = Math.min(stage.width, art.x + (region.x + region.width) * art.width);
  const bottom = Math.min(stage.height, art.y + (region.y + region.height) * art.height);
  return { x: left, y: top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
}
