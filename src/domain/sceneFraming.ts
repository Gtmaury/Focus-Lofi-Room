/** All wallpapers are 9:16 portrait art. */
export const ART_ASPECT = 9 / 16;

export type SceneFrame =
  | { mode: "cover" }
  | { mode: "fit-width"; width: number; height: number; top: number };

/**
 * On screens taller than the art, cover would slice the sides off, so the art keeps its full
 * width and the space above and below is filled with a blurred continuation of the same scene.
 */
export function frameScene(width: number, height: number): SceneFrame {
  if (width <= 0 || height <= 0 || width / height >= ART_ASPECT - 0.005) return { mode: "cover" };
  const artHeight = width / ART_ASPECT;
  return { mode: "fit-width", width, height: artHeight, top: (height - artHeight) / 2 };
}
