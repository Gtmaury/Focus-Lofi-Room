import { describe, expect, it } from "vitest";

import { COZY_DOCK_THEME } from "../src/theme/tokens";

describe("cozy dock theme tokens", () => {
  it("exposes the minimal dock palette", () => {
    expect(COZY_DOCK_THEME.accentAmber).toBe("#F2B05E");
    expect(COZY_DOCK_THEME.borderBronze).toBe("#4A3728");
    expect(COZY_DOCK_THEME.textPrimary).toBe("#F5ECE2");
    expect(COZY_DOCK_THEME.glassBg).toBe("rgba(27, 21, 18, 0.78)");
  });
});
