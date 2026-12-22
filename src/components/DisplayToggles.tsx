import { Pressable, Text, View } from "react-native";

import { useFocusRoom } from "@/providers/FocusRoomProvider";
import { COZY_DOCK_THEME } from "@/theme/tokens";

export function DisplayToggles() {
  const { display, toggleCrtPref, toggleScanlinesPref, t, scene } = useFocusRoom();
  const accent = scene.theme.accent;

  return (
    <View style={{ flexDirection: "row", gap: 6 }}>
      <Pressable testID="crt-toggle-legacy" onPress={toggleCrtPref}>
        <Text style={{ color: display.crt ? accent : COZY_DOCK_THEME.textMuted }}>{t("crt")}</Text>
      </Pressable>
      <Pressable testID="scanlines-toggle-legacy" onPress={toggleScanlinesPref}>
        <Text style={{ color: display.scanlines ? accent : COZY_DOCK_THEME.textMuted }}>
          {t("scanlines")}
        </Text>
      </Pressable>
    </View>
  );
}
