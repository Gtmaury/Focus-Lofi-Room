import { describe, expect, it } from "vitest";

import { COZY_THEME } from "../src/theme/tokens";

describe("cozy theme tokens", () => {
  it("exposes the vintage espresso and amber palette", () => {
    expect(COZY_THEME.color.espresso).toBe("#1B130E");
    expect(COZY_THEME.color.amber).toBe("#E8A84E");
    expect(COZY_THEME.color.parchment).toBe("#F4E7D3");
    expect(COZY_THEME.radius.control).toBe(8);
    expect(COZY_THEME.borderWidth).toBe(1);
    expect(COZY_THEME.surface.backdropScrim).toBe("rgba(18, 12, 8, 0.28)");
  });
});
