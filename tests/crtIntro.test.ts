import { describe, expect, it } from "vitest";

import { CRT_INTRO_BG, CRT_INTRO_PHASE_START, CRT_INTRO_TOTAL_MS, crtIntroPhase } from "../src/domain/crtIntro";

describe("CRT power-on intro", () => {
  it("runs for about 600 ms on a near-black background", () => {
    expect(CRT_INTRO_TOTAL_MS).toBe(600);
    expect(CRT_INTRO_BG).toBe("#06070A");
  });

  it("moves through black, beam, expand, bloom and done in order", () => {
    expect([0, 80, 220, 440, 600].map(crtIntroPhase)).toEqual(["black", "beam", "expand", "bloom", "done"]);
    expect([79, 219, 439, 599, 5000].map(crtIntroPhase)).toEqual(["black", "beam", "expand", "bloom", "done"]);
    expect(CRT_INTRO_PHASE_START.done).toBe(CRT_INTRO_TOTAL_MS);
  });
});
