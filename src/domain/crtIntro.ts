export type CrtIntroPhase = "black" | "beam" | "expand" | "bloom" | "done";

export const CRT_INTRO_TOTAL_MS = 600;
export const CRT_INTRO_BG = "#06070A";

/** When each phase of the power-on starts, in milliseconds. */
export const CRT_INTRO_PHASE_START: Record<CrtIntroPhase, number> = {
  black: 0,
  beam: 80,
  expand: 220,
  bloom: 440,
  done: CRT_INTRO_TOTAL_MS,
};

export function crtIntroPhase(elapsedMs: number): CrtIntroPhase {
  const phases = Object.keys(CRT_INTRO_PHASE_START) as CrtIntroPhase[];
  return phases.filter((phase) => elapsedMs >= CRT_INTRO_PHASE_START[phase]).pop() ?? "black";
}
