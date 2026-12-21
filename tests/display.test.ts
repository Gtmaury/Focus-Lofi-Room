import { describe, expect, it } from "vitest";

import { DEFAULT_DISPLAY_PREFS, normalizeDisplayPrefs, toggleCrt, toggleScanlines } from "../src/domain/display";
import { createMemoryStore } from "../src/storage/adapter";
import { loadDisplayPrefs, persistDisplayPrefs } from "../src/storage/persist";

describe("CRT display preference persistence", () => {
  it("defaults to CRT glow and scanlines on", () => {
    expect(normalizeDisplayPrefs(null)).toEqual(DEFAULT_DISPLAY_PREFS);
    expect(DEFAULT_DISPLAY_PREFS.crt).toBe(true);
    expect(DEFAULT_DISPLAY_PREFS.scanlines).toBe(true);
  });

  it("toggles CRT and scanlines, then persists across reload", async () => {
    const store = createMemoryStore();
    let prefs = toggleCrt(DEFAULT_DISPLAY_PREFS);
    prefs = toggleScanlines(prefs);
    expect(prefs).toEqual({ crt: false, scanlines: false });
    await persistDisplayPrefs(store, prefs);
    expect(await loadDisplayPrefs(store)).toEqual(prefs);
  });
});
