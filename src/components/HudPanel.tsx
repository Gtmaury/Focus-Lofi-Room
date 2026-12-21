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
      className={`rounded-xl border px-3 py-3 ${className}`}
      style={{
        backgroundColor: "rgba(10, 12, 24, 0.78)",
        borderColor: `${accentColor}66`,
      }}
    >
      {children}
    </View>
  );
}
