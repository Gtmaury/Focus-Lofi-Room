import { Pressable, Text, View } from "react-native";

import { useFocusRoom } from "@/providers/FocusRoomProvider";

export function DisplayToggles() {
  const { display, toggleMode, toggleScanlinesPref, scene } = useFocusRoom();
  const lofi = display.mode === "lofi-crt";

  return (
    <View className="flex-row flex-wrap items-center gap-2">
      <Pressable
        testID="display-mode-toggle"
        accessibilityRole="button"
        accessibilityLabel={lofi ? "Switch to CRT Terminal mode" : "Switch to Lofi + CRT mode"}
        onPress={toggleMode}
        className="rounded-sm border-2 px-2 py-1"
        style={{
          borderColor: scene.accentColor,
          backgroundColor: lofi ? `${scene.accentColor}33` : "#0b1a12",
        }}
      >
        <Text className="font-mono text-[11px] text-white">{lofi ? "Lofi + CRT" : "CRT Terminal"}</Text>
      </Pressable>
      <Pressable
        testID="scanlines-toggle"
        accessibilityRole="button"
        accessibilityLabel={display.scanlines ? "Turn scanlines off" : "Turn scanlines on"}
        onPress={toggleScanlinesPref}
        className="rounded-sm border-2 px-2 py-1"
        style={{
          borderColor: display.scanlines ? scene.accentColor : "rgba(255,255,255,0.28)",
          backgroundColor: display.scanlines ? `${scene.accentColor}22` : "#0b1a12",
        }}
      >
        <Text className="font-mono text-[11px] text-white">
          Scanlines {display.scanlines ? "On" : "Off"}
        </Text>
      </Pressable>
    </View>
  );
}
