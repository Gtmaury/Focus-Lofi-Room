export type SceneTheme = {
  accent: string;
  accentBorder: string;
  accentFill: string;
  glassTint: string;
  onAccent: string;
};

export const ON_ACCENT = "#1A1311";

export const SCENE_PALETTES = {
  aqua: {
    accent: "#38D9D9",
    accentBorder: "#38D9D9",
    accentFill: "rgba(56, 217, 217, 0.18)",
    glassTint: "rgba(11, 24, 27, 0.82)",
    onAccent: ON_ACCENT,
  },
  ember: {
    accent: "#FF6B4A",
    accentBorder: "#FF6B4A",
    accentFill: "rgba(255, 107, 74, 0.18)",
    glassTint: "rgba(28, 16, 15, 0.82)",
    onAccent: ON_ACCENT,
  },
  amber: {
    accent: "#F2B866",
    accentBorder: "#F2B866",
    accentFill: "rgba(242, 184, 102, 0.18)",
    glassTint: "rgba(26, 19, 17, 0.82)",
    onAccent: ON_ACCENT,
  },
  mint: {
    accent: "#6EE7A0",
    accentBorder: "#6EE7A0",
    accentFill: "rgba(110, 231, 160, 0.18)",
    glassTint: "rgba(13, 26, 20, 0.82)",
    onAccent: ON_ACCENT,
  },
  coral: {
    accent: "#FF8E6E",
    accentBorder: "#FF8E6E",
    accentFill: "rgba(255, 142, 110, 0.18)",
    glassTint: "rgba(28, 18, 18, 0.82)",
    onAccent: ON_ACCENT,
  },
  honey: {
    accent: "#F5A64B",
    accentBorder: "#F5A64B",
    accentFill: "rgba(245, 166, 75, 0.18)",
    glassTint: "rgba(26, 21, 17, 0.82)",
    onAccent: ON_ACCENT,
  },
} as const satisfies Record<string, SceneTheme>;

export function resolveSceneTheme(theme: SceneTheme | undefined): SceneTheme {
  return theme ?? SCENE_PALETTES.aqua;
}

function channel(value: number): number {
  const scaled = value / 255;
  return scaled <= 0.04045 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  const raw = hex.replace("#", "");
  const r = channel(Number.parseInt(raw.slice(0, 2), 16));
  const g = channel(Number.parseInt(raw.slice(2, 4), 16));
  const b = channel(Number.parseInt(raw.slice(4, 6), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(foreground: string, background: string): number {
  const lighter = Math.max(relativeLuminance(foreground), relativeLuminance(background));
  const darker = Math.min(relativeLuminance(foreground), relativeLuminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}
