import { Pressable, Text, View } from "react-native";

import { useFocusRoom } from "@/providers/FocusRoomProvider";
import { COZY_THEME } from "@/theme/tokens";

export function DisplayToggles() {
  const { display, toggleMode, toggleScanlinesPref } = useFocusRoom();
  const lofi = display.mode === "lofi-crt";

  return (
    <View
      className="flex-row items-center overflow-hidden"
      style={{
        borderRadius: COZY_THEME.radius.control,
        borderWidth: 1,
        borderColor: COZY_THEME.color.bronzeBorder,
        backgroundColor: COZY_THEME.color.walnutDark,
      }}
    >
      <Pressable
        testID="display-mode-toggle"
        accessibilityRole="button"
        accessibilityLabel={lofi ? "Switch to CRT Terminal mode" : "Switch to Lofi + CRT mode"}
        onPress={toggleMode}
        className="px-2 py-1"
        style={{
          backgroundColor: lofi ? COZY_THEME.color.amberTint : "transparent",
          borderRightWidth: 1,
          borderRightColor: COZY_THEME.color.bronzeBorder,
        }}
      >
        <Text className="font-mono text-[11px]" style={{ color: lofi ? COZY_THEME.color.parchment : COZY_THEME.color.sand }}>
          {lofi ? "Lofi + CRT" : "CRT Terminal"}
        </Text>
      </Pressable>
      <Pressable
        testID="scanlines-toggle"
        accessibilityRole="button"
        accessibilityLabel={display.scanlines ? "Turn scanlines off" : "Turn scanlines on"}
        onPress={toggleScanlinesPref}
        className="px-2 py-1"
        style={{
          backgroundColor: display.scanlines ? COZY_THEME.color.amberTint : "transparent",
        }}
      >
        <Text
          className="font-mono text-[11px]"
          style={{ color: display.scanlines ? COZY_THEME.color.parchment : COZY_THEME.color.sand }}
        >
          Scanlines {display.scanlines ? "On" : "Off"}
        </Text>
      </Pressable>
    </View>
  );
}
