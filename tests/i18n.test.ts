import { describe, expect, it } from "vitest";

import { detectDefaultLocale, dictionaryKeys, I18N, normalizeLocale, translate } from "../src/domain/i18n";
import { toggleDockPopover } from "../src/domain/ui";
import { createMemoryStore } from "../src/storage/adapter";
import { loadLocale, persistLocale } from "../src/storage/persist";

describe("EN/ES i18n", () => {
  it("covers every English key in Spanish", () => {
    for (const key of dictionaryKeys()) {
      expect(I18N.es[key]).toBeTruthy();
      expect(translate("es", key)).toBe(I18N.es[key]);
    }
  });

  it("drops keys left over from the removed CRT toggles and Pro scene lock", () => {
    for (const key of ["crt", "scanlines", "pro", "lockedScene"]) {
      expect(I18N.en).not.toHaveProperty(key);
      expect(I18N.es).not.toHaveProperty(key);
    }
    expect(dictionaryKeys()).not.toEqual(expect.arrayContaining(["crt", "scanlines", "pro", "lockedScene"]));
  });

  it("defaults to Spanish when the device locale starts with es", () => {
    expect(detectDefaultLocale("es-MX")).toBe("es");
    expect(detectDefaultLocale("en-US")).toBe("en");
    expect(normalizeLocale("es")).toBe("es");
  });

  it("persists the selected locale", async () => {
    const store = createMemoryStore();
    await persistLocale(store, "es");
    expect(await loadLocale(store)).toBe("es");
  });
});

describe("dock popover state", () => {
  it("keeps at most one popover open and toggles closed", () => {
    expect(toggleDockPopover(null, "mixer")).toBe("mixer");
    expect(toggleDockPopover("mixer", "tasks")).toBe("tasks");
    expect(toggleDockPopover("tasks", "tasks")).toBeNull();
  });
});
