import type { ReactNode } from "react";
import { Platform, View } from "react-native";

import { COZY_THEME } from "@/theme/tokens";

export function HudPanel({
  children,
  className = "",
  variant = "panel",
}: {
  children: ReactNode;
  accentColor?: string;
  className?: string;
  variant?: "panel" | "timer";
}) {
  return (
    <View
      className={`px-3 py-3 ${className}`}
      style={{
        backgroundColor: variant === "timer" ? COZY_THEME.surface.timerBg : COZY_THEME.surface.panelBg,
        borderRadius: COZY_THEME.radius.control,
        borderWidth: COZY_THEME.borderWidth,
        borderColor: COZY_THEME.color.bronzeBorder,
        ...(Platform.OS === "web"
          ? ({
              backdropFilter: "blur(8px)",
              WebkitBackdropFilter: "blur(8px)",
            } as object)
          : null),
      }}
    >
      {children}
    </View>
  );
}
