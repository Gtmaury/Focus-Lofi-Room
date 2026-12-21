export type DisplayMode = "lofi-crt" | "crt-terminal";

export interface DisplayPrefs {
  mode: DisplayMode;
  scanlines: boolean;
}

export const DEFAULT_DISPLAY_PREFS: DisplayPrefs = {
  mode: "lofi-crt",
  scanlines: true,
};

export function normalizeDisplayPrefs(raw: unknown): DisplayPrefs {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_DISPLAY_PREFS };
  const value = raw as Partial<DisplayPrefs>;
  return {
    mode: value.mode === "crt-terminal" ? "crt-terminal" : "lofi-crt",
    scanlines: value.scanlines !== false,
  };
}

export function toggleDisplayMode(prefs: DisplayPrefs): DisplayPrefs {
  return {
    ...prefs,
    mode: prefs.mode === "lofi-crt" ? "crt-terminal" : "lofi-crt",
  };
}

export function toggleScanlines(prefs: DisplayPrefs): DisplayPrefs {
  return { ...prefs, scanlines: !prefs.scanlines };
}
