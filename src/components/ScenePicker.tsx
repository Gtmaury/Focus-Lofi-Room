import { Pressable, ScrollView, Text, View } from "react-native";

import { isSceneLocked } from "@/domain/entitlements";
import { useFocusRoom } from "@/providers/FocusRoomProvider";

export function ScenePicker() {
  const { scenes, scene, selectScene, entitlements, lockedSceneMessage } = useFocusRoom();

  return (
    <View className="w-full">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 4 }}>
        {scenes.map((item) => {
          const locked = isSceneLocked(entitlements, item);
          const active = item.id === scene.id;
          return (
            <Pressable
              key={item.id}
              testID={`scene-${item.id}`}
              onPress={() => selectScene(item.id)}
              className="rounded-lg border px-3 py-2"
              style={{
                borderColor: active ? item.accentColor : "rgba(255,255,255,0.2)",
                backgroundColor: active ? `${item.accentColor}33` : "rgba(10,12,24,0.72)",
                opacity: locked ? 0.7 : 1,
              }}
            >
              <Text className="text-xs font-semibold text-white">
                {item.name}
                {locked ? " · Pro" : ""}
              </Text>
              <Text className="max-w-[160px] text-[10px] text-slate-300">{item.tagline}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {lockedSceneMessage ? (
        <Text testID="locked-scene-message" className="mt-2 text-center text-xs text-amber-200">
          {lockedSceneMessage}
        </Text>
      ) : null}
    </View>
  );
}
