export const COZY_THEME = {
  color: {
    espresso: "#1B130E",
    walnutDark: "#241913",
    walnutLight: "#3D2B21",
    parchment: "#F4E7D3",
    sand: "#BFA88F",
    amber: "#E8A84E",
    amberHover: "#F2BA68",
    terracotta: "#D97757",
    terracottaHover: "#E88B6D",
    bronzeBorder: "rgba(216, 168, 108, 0.32)",
    bronzeBorderStrong: "rgba(216, 168, 108, 0.55)",
    bronzeTint: "rgba(216, 168, 108, 0.08)",
    amberTint: "rgba(232, 168, 78, 0.14)",
    amberGlow: "rgba(232, 168, 78, 0.30)",
  },
  surface: {
    panelBg: "rgba(27, 19, 14, 0.65)",
    timerBg: "rgba(27, 19, 14, 0.45)",
    sceneCardBg: "rgba(27, 19, 14, 0.62)",
    backdropScrim: "rgba(18, 12, 8, 0.28)",
  },
  radius: {
    control: 8,
  },
  borderWidth: 1,
} as const;

export const cozyControlStyle = {
  borderRadius: COZY_THEME.radius.control,
  borderWidth: COZY_THEME.borderWidth,
  borderColor: COZY_THEME.color.bronzeBorder,
} as const;
