import { describe, expect, it } from "vitest";

import {
  DEFAULT_DISPLAY_PREFS,
  normalizeDisplayPrefs,
  toggleDisplayMode,
  toggleScanlines,
} from "../src/domain/display";
import { createMemoryStore } from "../src/storage/adapter";
import { loadDisplayPrefs, persistDisplayPrefs } from "../src/storage/persist";

describe("CRT display preference persistence", () => {
  it("defaults to Lofi + CRT with scanlines on", () => {
    expect(normalizeDisplayPrefs(null)).toEqual(DEFAULT_DISPLAY_PREFS);
    expect(DEFAULT_DISPLAY_PREFS.mode).toBe("lofi-crt");
    expect(DEFAULT_DISPLAY_PREFS.scanlines).toBe(true);
  });

  it("toggles mode and scanlines, then persists across reload", async () => {
    const store = createMemoryStore();
    let prefs = toggleDisplayMode(DEFAULT_DISPLAY_PREFS);
    prefs = toggleScanlines(prefs);
    expect(prefs.mode).toBe("crt-terminal");
    expect(prefs.scanlines).toBe(false);

    await persistDisplayPrefs(store, prefs);
    const restored = await loadDisplayPrefs(store);
    expect(restored).toEqual(prefs);
  });
});
