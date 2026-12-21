import { Pressable, ScrollView, Text, View } from "react-native";

import { isSceneLocked } from "@/domain/entitlements";
import { useFocusRoom } from "@/providers/FocusRoomProvider";
import { COZY_THEME } from "@/theme/tokens";

export function ScenePicker() {
  const { scenes, scene, selectScene, entitlements, lockedSceneMessage } = useFocusRoom();

  return (
    <View className="w-full">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, paddingHorizontal: 2, flexGrow: 1 }}
      >
        {scenes.map((item) => {
          const locked = isSceneLocked(entitlements, item);
          const active = item.id === scene.id;
          return (
            <Pressable
              key={item.id}
              testID={`scene-${item.id}`}
              onPress={() => selectScene(item.id)}
              className="min-w-[150px] flex-1 px-3 py-2"
              style={{
                borderRadius: COZY_THEME.radius.control,
                borderWidth: 1,
                borderColor: active ? COZY_THEME.color.amber : COZY_THEME.color.bronzeBorder,
                backgroundColor: COZY_THEME.surface.sceneCardBg,
                opacity: locked ? 0.72 : 1,
                shadowColor: active ? COZY_THEME.color.amber : "transparent",
                shadowOpacity: active ? 0.45 : 0,
                shadowRadius: active ? 10 : 0,
              }}
            >
              <View className="flex-row items-center gap-1">
                {active ? (
                  <View
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: 6,
                      backgroundColor: COZY_THEME.color.amber,
                    }}
                  />
                ) : null}
                <Text className="font-mono text-xs" style={{ color: COZY_THEME.color.parchment }}>
                  {item.name}
                  {locked ? " · Pro" : ""}
                </Text>
                {locked ? (
                  <Text className="font-mono text-[10px]" style={{ color: COZY_THEME.color.sand }}>
                    🔒
                  </Text>
                ) : null}
              </View>
              <Text className="max-w-[180px] font-mono text-[10px]" style={{ color: COZY_THEME.color.sand }}>
                {item.tagline}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {lockedSceneMessage ? (
        <Text
          testID="locked-scene-message"
          className="mt-2 text-center font-mono text-xs"
          style={{ color: COZY_THEME.color.amber }}
        >
          {lockedSceneMessage}
        </Text>
      ) : null}
    </View>
  );
}
