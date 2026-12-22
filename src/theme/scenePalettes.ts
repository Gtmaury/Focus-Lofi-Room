export type SceneTheme = {
  accent: string;
  accentBorder: string;
  accentFill: string;
  glassTint: string;
  onAccent: string;
};

export const ON_ACCENT = "#1A1311";

export const SCENE_PALETTES = {
  amber: {
    accent: "#F2B05E",
    accentBorder: "#F2B05E",
    accentFill: "rgba(242, 176, 94, 0.18)",
    glassTint: "rgba(26, 19, 17, 0.82)",
    onAccent: ON_ACCENT,
  },
  cyan: {
    accent: "#67C6FF",
    accentBorder: "#67C6FF",
    accentFill: "rgba(103, 198, 255, 0.18)",
    glassTint: "rgba(14, 20, 26, 0.82)",
    onAccent: ON_ACCENT,
  },
  coral: {
    accent: "#F4978E",
    accentBorder: "#F4978E",
    accentFill: "rgba(244, 151, 142, 0.18)",
    glassTint: "rgba(28, 18, 18, 0.82)",
    onAccent: ON_ACCENT,
  },
  sage: {
    accent: "#7BD88F",
    accentBorder: "#7BD88F",
    accentFill: "rgba(123, 216, 143, 0.18)",
    glassTint: "rgba(16, 24, 18, 0.82)",
    onAccent: ON_ACCENT,
  },
} as const satisfies Record<string, SceneTheme>;

export function resolveSceneTheme(theme: SceneTheme | undefined): SceneTheme {
  return theme ?? SCENE_PALETTES.amber;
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
