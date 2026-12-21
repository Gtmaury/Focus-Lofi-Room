import { useEffect, useState } from "react";
import { ScrollView, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { CrtMonitor } from "@/components/CrtMonitor";
import { DisplayToggles } from "@/components/DisplayToggles";
import { MixerPanel } from "@/components/MixerPanel";
import { PixelBackdrop } from "@/components/PixelBackdrop";
import { ScenePicker } from "@/components/ScenePicker";
import { StatusLed } from "@/components/StatusLed";
import { TaskPanel } from "@/components/TaskPanel";
import { TimerPanel } from "@/components/TimerPanel";
import { TipJar } from "@/components/TipJar";
import { useFocusRoom } from "@/providers/FocusRoomProvider";
import { COZY_THEME } from "@/theme/tokens";

export default function FocusRoomScreen() {
  const { scene, display, timer } = useFocusRoom();
  const { width } = useWindowDimensions();
  const [wide, setWide] = useState(false);
  const [compact, setCompact] = useState(true);

  useEffect(() => {
    setWide(width >= 960);
    setCompact(width < 768);
  }, [width]);

  return (
    <View className="flex-1" style={{ backgroundColor: COZY_THEME.color.espresso }} testID="focus-room">
      <SafeAreaView className="flex-1" style={{ padding: compact ? 6 : 12 }}>
        <CrtMonitor scanlines={display.scanlines} compact={compact}>
          <PixelBackdrop scene={scene} visible={display.mode === "lofi-crt"} />
          <ScrollView
            className="flex-1"
            contentContainerStyle={{ padding: compact ? 10 : 14, paddingBottom: 20, maxWidth: "100%" }}
            keyboardShouldPersistTaps="handled"
          >
            <View className={`mb-3 gap-2 ${wide ? "flex-row items-center justify-between" : ""}`}>
              <View className={wide ? "min-w-[180px]" : ""}>
                <Text className="font-mono text-base font-bold uppercase" style={{ color: COZY_THEME.color.parchment }}>
                  Focus Lofi OS
                </Text>
                <Text
                  testID="active-scene-name"
                  className="font-mono text-xs uppercase"
                  style={{ color: COZY_THEME.color.sand }}
                >
                  {scene.name}
                </Text>
              </View>
              <View className={`flex-row flex-wrap items-center gap-2 ${wide ? "flex-1 justify-center" : ""}`}>
                <DisplayToggles />
                <TipJar />
              </View>
              <View className={wide ? "min-w-[150px] items-end" : "mt-1"}>
                <StatusLed running={timer.status === "running"} />
              </View>
            </View>

            <View className={`gap-3 ${wide ? "flex-row items-start" : ""}`}>
              {wide ? (
                <View className="w-[280px] shrink-0">
                  <TaskPanel />
                </View>
              ) : null}

              <View className={`items-center ${wide ? "flex-1" : "w-full"}`}>
                <TimerPanel />
              </View>

              {wide ? (
                <View className="w-[280px] shrink-0">
                  <MixerPanel />
                </View>
              ) : null}
            </View>

            {!wide ? (
              <View className="mt-3 gap-3">
                <MixerPanel />
                <TaskPanel />
              </View>
            ) : null}

            <View className="mt-3">
              <ScenePicker />
            </View>
          </ScrollView>
        </CrtMonitor>
      </SafeAreaView>
    </View>
  );
}
