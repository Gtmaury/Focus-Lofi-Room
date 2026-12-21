import { useEffect, useState } from "react";
import { ScrollView, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { CrtMonitor } from "@/components/CrtMonitor";
import { DisplayToggles } from "@/components/DisplayToggles";
import { MixerPanel } from "@/components/MixerPanel";
import { PixelBackdrop } from "@/components/PixelBackdrop";
import { ScenePicker } from "@/components/ScenePicker";
import { TaskPanel } from "@/components/TaskPanel";
import { TimerPanel } from "@/components/TimerPanel";
import { TipJar } from "@/components/TipJar";
import { useFocusRoom } from "@/providers/FocusRoomProvider";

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
    <View className="flex-1 bg-[#0b0d12]" testID="focus-room">
      <SafeAreaView className="flex-1" style={{ padding: compact ? 6 : 16 }}>
        <CrtMonitor
          accentColor={scene.accentColor}
          scanlines={display.scanlines}
          timerRunning={timer.status === "running"}
          compact={compact}
        >
          <PixelBackdrop scene={scene} visible={display.mode === "lofi-crt"} />
          <ScrollView
            className="flex-1"
            contentContainerStyle={{ padding: compact ? 10 : 16, paddingBottom: 28, maxWidth: "100%" }}
            keyboardShouldPersistTaps="handled"
          >
            <View className="mb-3 flex-row items-start justify-between gap-2">
              <View className="flex-1">
                <Text className="font-mono text-base text-[#d7ffe8]">FOCUS LOFI OS</Text>
                <Text testID="active-scene-name" className="font-mono text-xs" style={{ color: scene.accentColor }}>
                  {scene.name}
                </Text>
              </View>
              <TipJar />
            </View>

            <View className="mb-3">
              <DisplayToggles />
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
