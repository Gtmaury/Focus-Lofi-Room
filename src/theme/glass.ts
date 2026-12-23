import { Platform } from "react-native";

import type { SceneTheme } from "@/theme/scenePalettes";
import { COZY_DOCK_THEME } from "@/theme/tokens";

export function glassSurface(theme: SceneTheme, radius = 28) {
  return {
    backgroundColor: theme.glassTint,
    borderWidth: 1,
    borderColor: COZY_DOCK_THEME.borderBronze,
    borderRadius: radius,
    ...(Platform.OS === "web"
      ? ({ backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)" } as object)
      : null),
  };
}

export function accentGlow(accent: string, radius = 10) {
  return Platform.OS === "web"
    ? ({ boxShadow: `0 0 ${radius}px ${accent}66` } as object)
    : { shadowColor: accent, shadowOpacity: 0.55, shadowRadius: radius, elevation: 4 };
}
