import type { ReactNode } from "react";
import { View } from "react-native";

export function HudPanel({
  children,
  accentColor,
  className = "",
}: {
  children: ReactNode;
  accentColor: string;
  className?: string;
}) {
  return (
    <View
      className={`border-2 px-3 py-3 ${className}`}
      style={{
        backgroundColor: "rgba(6, 14, 12, 0.86)",
        borderColor: accentColor,
        borderTopColor: "#d7ffe8",
        borderLeftColor: "#d7ffe8",
        borderRightColor: "#1a3328",
        borderBottomColor: "#1a3328",
      }}
    >
      {children}
    </View>
  );
}
