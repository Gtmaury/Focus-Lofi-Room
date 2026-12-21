import { useEffect, useState } from "react";
import { ScrollView, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { MixerPanel } from "@/components/MixerPanel";
import { PixelBackdrop } from "@/components/PixelBackdrop";
import { ScenePicker } from "@/components/ScenePicker";
import { TaskPanel } from "@/components/TaskPanel";
import { TimerPanel } from "@/components/TimerPanel";
import { TipJar } from "@/components/TipJar";
import { useFocusRoom } from "@/providers/FocusRoomProvider";

export default function FocusRoomScreen() {
  const { scene } = useFocusRoom();
  const { width } = useWindowDimensions();
  const [wide, setWide] = useState(false);

  useEffect(() => {
    setWide(width >= 960);
  }, [width]);

  return (
    <View className="flex-1 bg-[#070914]" testID="focus-room">
      <PixelBackdrop scene={scene} />
      <SafeAreaView className="flex-1">
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ padding: 12, paddingBottom: 28, maxWidth: "100%" }}
          keyboardShouldPersistTaps="handled"
        >
          <View className="mb-3 flex-row items-center justify-between gap-2">
            <View className="flex-1">
              <Text className="text-lg font-semibold text-white">Focus Lofi Room</Text>
              <Text testID="active-scene-name" className="text-xs text-slate-200">
                {scene.name}
              </Text>
            </View>
            <TipJar />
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
      </SafeAreaView>
    </View>
  );
}
