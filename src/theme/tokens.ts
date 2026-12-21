export const COZY_DOCK_THEME = {
  glassBg: "rgba(27, 21, 18, 0.78)",
  glassBgElevated: "rgba(27, 21, 18, 0.88)",
  borderBronze: "#4A3728",
  borderActive: "rgba(242, 176, 94, 0.65)",
  accentAmber: "#F2B05E",
  accentAmberHover: "#E09B45",
  textPrimary: "#F5ECE2",
  textMuted: "#B8A694",
  trackInactive: "#3A2C23",
  vignetteEdge: "rgba(18, 13, 10, 0.28)",
} as const;

export const COZY_THEME = {
  color: {
    espresso: "#1B1512",
    walnutDark: "#1B1512",
    walnutLight: "#3A2C23",
    parchment: COZY_DOCK_THEME.textPrimary,
    sand: COZY_DOCK_THEME.textMuted,
    amber: COZY_DOCK_THEME.accentAmber,
    amberHover: COZY_DOCK_THEME.accentAmberHover,
    terracotta: "#D97757",
    terracottaHover: "#E88B6D",
    bronzeBorder: COZY_DOCK_THEME.borderBronze,
    bronzeBorderStrong: COZY_DOCK_THEME.borderActive,
    bronzeTint: "rgba(74, 55, 40, 0.35)",
    amberTint: "rgba(242, 176, 94, 0.16)",
    amberGlow: "rgba(242, 176, 94, 0.30)",
  },
  surface: {
    panelBg: COZY_DOCK_THEME.glassBg,
    timerBg: COZY_DOCK_THEME.glassBg,
    sceneCardBg: COZY_DOCK_THEME.glassBgElevated,
    backdropScrim: COZY_DOCK_THEME.vignetteEdge,
  },
  radius: {
    control: 12,
  },
  borderWidth: 1,
} as const;
