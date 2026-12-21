export interface DisplayPrefs {
  crt: boolean;
  scanlines: boolean;
}

export const DEFAULT_DISPLAY_PREFS: DisplayPrefs = {
  crt: true,
  scanlines: true,
};

export function normalizeDisplayPrefs(raw: unknown): DisplayPrefs {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_DISPLAY_PREFS };
  const value = raw as Partial<DisplayPrefs> & { mode?: string };
  const crt = typeof value.crt === "boolean" ? value.crt : value.mode !== "crt-terminal";
  return {
    crt,
    scanlines: value.scanlines !== false,
  };
}

export function toggleCrt(prefs: DisplayPrefs): DisplayPrefs {
  return { ...prefs, crt: !prefs.crt };
}

export function toggleScanlines(prefs: DisplayPrefs): DisplayPrefs {
  return { ...prefs, scanlines: !prefs.scanlines };
}
