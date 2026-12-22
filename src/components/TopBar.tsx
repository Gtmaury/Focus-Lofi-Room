import { Platform, Pressable, Text, View } from "react-native";

import type { SceneTheme } from "@/theme/scenePalettes";
import { glassSurface } from "@/theme/glass";
import { COZY_DOCK_THEME } from "@/theme/tokens";

export function TopBar({
  theme,
  title,
  sceneName,
  locale,
  mobile,
  onToggleLocale,
  onLayout,
}: {
  theme: SceneTheme;
  title: string;
  sceneName: string;
  locale: "en" | "es";
  mobile: boolean;
  onToggleLocale: () => void;
  onLayout: (height: number) => void;
}) {
  return (
    <View
      testID="top-bar"
      onLayout={(event) => onLayout(event.nativeEvent.layout.height)}
      style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 9, flexShrink: 1, minWidth: 0 }}>
        <View
          testID="brand-dot"
          style={{
            width: 8,
            height: 8,
            borderRadius: 8,
            backgroundColor: theme.accent,
            shadowColor: theme.accent,
            shadowOpacity: 0.9,
            shadowRadius: 6,
            ...(Platform.OS === "web" ? ({ boxShadow: `0 0 8px ${theme.accent}` } as object) : null),
          }}
        />
        <Text
          testID="wordmark"
          numberOfLines={1}
          style={{ color: COZY_DOCK_THEME.textPrimary, fontWeight: "600", letterSpacing: 0.3, fontSize: 15 }}
        >
          {title}
        </Text>
        {mobile ? null : (
          <Text testID="active-scene-name" numberOfLines={1} style={{ color: COZY_DOCK_THEME.textMuted, fontSize: 12 }}>
            {sceneName}
          </Text>
        )}
      </View>
      <Pressable
        testID="locale-toggle"
        accessibilityLabel={locale === "en" ? "ES" : "EN"}
        onPress={onToggleLocale}
        style={[glassSurface(theme, 22), { width: 44, height: 44, alignItems: "center", justifyContent: "center" }]}
      >
        <Text style={{ color: COZY_DOCK_THEME.textPrimary, fontWeight: "700", fontSize: 12 }}>
          {locale.toUpperCase()}
        </Text>
      </Pressable>
    </View>
  );
}
