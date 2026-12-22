import { Image, Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { sceneLabel } from "@/domain/i18n";
import type { SceneAsset } from "@/domain/types";
import { useFocusRoom } from "@/providers/FocusRoomProvider";
import { glassSurface } from "@/theme/glass";
import type { SceneTheme } from "@/theme/scenePalettes";
import { COZY_DOCK_THEME } from "@/theme/tokens";

function thumbWeb(scene: SceneAsset): string {
  return scene.mobileWebAsset ?? scene.webAsset ?? `/scenes/mobile/${scene.id}.webp`;
}

export function ScenesSheet({
  theme,
  maxHeight,
  onClose,
}: {
  theme: SceneTheme;
  maxHeight: number;
  onClose: () => void;
}) {
  const room = useFocusRoom();
  const { width } = useWindowDimensions();
  const desktopGrid = width >= 768;
  return (
    <View testID="popover-scenes" style={[glassSurface(theme, 28), { padding: 16, maxHeight }]}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
        <Text style={{ color: COZY_DOCK_THEME.textPrimary, fontWeight: "700", fontSize: 18 }}>{room.t("scenes")}</Text>
        <CloseButton theme={theme} onPress={onClose} label={room.t("close")} />
      </View>
      <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 8 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
          {room.scenes.map((item) => {
            const active = item.id === room.scene.id;
            return (
              <Pressable
                key={item.id}
                testID={`scene-${item.id}`}
                accessibilityLabel={sceneLabel(room.locale, item.id)}
                onPress={() => room.selectScene(item.id)}
                style={{ width: "47.5%", gap: 6 }}
              >
                <View
                  style={{
                    borderRadius: 16,
                    borderWidth: active ? 2 : 1,
                    borderColor: active ? theme.accent : COZY_DOCK_THEME.borderBronze,
                    overflow: "hidden",
                    backgroundColor: "rgba(10, 7, 6, 0.6)",
                  }}
                >
                  <SceneThumb scene={item} aspectRatio={desktopGrid ? 16 / 10 : 3 / 4} />
                  <View
                    style={{
                      position: "absolute",
                      top: 6,
                      left: 6,
                      paddingHorizontal: 6,
                      paddingVertical: 2,
                      borderRadius: 999,
                      backgroundColor: "rgba(10, 7, 6, 0.72)",
                    }}
                  >
                    <Text style={{ color: COZY_DOCK_THEME.textPrimary, fontSize: 8, fontWeight: "700", letterSpacing: 0.6 }}>
                      {item.mediaType === "video" ? room.t("loopBadge") : room.t("stillBadge")}
                    </Text>
                  </View>
                  {active ? (
                    <View
                      style={{
                        position: "absolute",
                        top: 6,
                        right: 6,
                        width: 18,
                        height: 18,
                        borderRadius: 9,
                        backgroundColor: theme.accent,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Ionicons name="checkmark" size={12} color={theme.onAccent} />
                    </View>
                  ) : null}
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                  <View style={{ width: 7, height: 7, borderRadius: 7, backgroundColor: item.theme.accent }} />
                  <Text numberOfLines={1} style={{ color: active ? theme.accent : COZY_DOCK_THEME.textMuted, fontSize: 11, flex: 1 }}>
                    {sceneLabel(room.locale, item.id)}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

function SceneThumb({ scene, aspectRatio }: { scene: SceneAsset; aspectRatio: number }) {
  if (Platform.OS === "web") {
    return (
      <img
        src={thumbWeb(scene)}
        alt={scene.name}
        data-testid={`scene-thumb-${scene.id}`}
        style={{ width: "100%", aspectRatio, objectFit: "cover", objectPosition: "50% 42%", display: "block" }}
      />
    );
  }
  return (
    <Image
      testID={`scene-thumb-${scene.id}`}
      source={scene.mobileSource ?? (typeof scene.source === "number" ? scene.source : { uri: String(scene.source) })}
      resizeMode="cover"
      style={{ width: "100%", aspectRatio }}
    />
  );
}

export function CloseButton({ theme, onPress, label }: { theme: SceneTheme; onPress: () => void; label: string }) {
  return (
    <Pressable
      testID="popover-close"
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(245, 236, 226, 0.06)",
        borderWidth: 1,
        borderColor: COZY_DOCK_THEME.borderBronze,
      }}
    >
      <Text style={{ color: COZY_DOCK_THEME.textPrimary, fontSize: 18, lineHeight: 20 }}>×</Text>
    </Pressable>
  );
}
