import { Image, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { sceneShortLabel } from "@/domain/i18n";
import type { SceneAsset } from "@/domain/types";
import { useFocusRoom } from "@/providers/FocusRoomProvider";
import { glassSurface } from "@/theme/glass";
import type { SceneTheme } from "@/theme/scenePalettes";
import { COZY_DOCK_THEME } from "@/theme/tokens";

function thumbWeb(scene: SceneAsset): string {
  return scene.mobileWebAsset ?? scene.webAsset ?? `/scenes/mobile/${scene.id}.webp`;
}

/** Card padding, border, and header above the grid. */
const SHEET_CHROME = 82;
const GAP = 10;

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
  const rows = Math.ceil(room.scenes.length / 2);
  // Rows shrink with the sheet so every scene fits without scrolling.
  const tileHeight = Math.min(150, Math.max(56, Math.floor((maxHeight - SHEET_CHROME - GAP * (rows - 1)) / rows)));
  return (
    <View testID="popover-scenes" style={[glassSurface(theme, 28), { padding: 16, maxHeight, overflow: "hidden" }]}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
        <Text style={{ color: COZY_DOCK_THEME.textPrimary, fontWeight: "700", fontSize: 18 }}>{room.t("scenes")}</Text>
        <CloseButton theme={theme} onPress={onClose} label={room.t("close")} />
      </View>
      <View testID="scenes-grid" style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: GAP }}>
        {room.scenes.map((item) => {
          const active = item.id === room.scene.id;
          const name = sceneShortLabel(room.locale, item.id);
          return (
            <Pressable
              key={item.id}
              testID={`scene-${item.id}`}
              accessibilityRole="button"
              accessibilityLabel={name}
              accessibilityState={{ selected: active }}
              {...(Platform.OS === "web" ? ({ "aria-pressed": active } as object) : null)}
              onPress={() => room.selectScene(item.id)}
              style={{
                width: "48.5%",
                height: tileHeight,
                borderRadius: 14,
                borderWidth: 3,
                borderColor: active ? theme.accent : COZY_DOCK_THEME.borderBronze,
                backgroundColor: "#0A0706",
                overflow: "hidden",
                transform: [{ translateY: active ? -2 : 0 }],
                elevation: active ? 8 : 0,
                ...(active && Platform.OS === "web" ? ({ boxShadow: `0 6px 16px rgba(0, 0, 0, 0.55), 0 0 12px ${theme.accent}` } as object) : null),
              }}
            >
              <SceneThumb scene={item} />
              {active ? null : <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(8, 5, 4, 0.5)" }]} />}
              <View
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  bottom: 0,
                  paddingHorizontal: 6,
                  paddingVertical: 3,
                  backgroundColor: "rgba(10, 7, 6, 0.8)",
                }}
              >
                <Text
                  numberOfLines={1}
                  style={{
                    color: active ? theme.accent : COZY_DOCK_THEME.textMuted,
                    fontSize: 12,
                    lineHeight: 15,
                    fontWeight: active ? "700" : "500",
                    textAlign: "center",
                  }}
                >
                  {name}
                </Text>
              </View>
              {active ? (
                <View
                  testID="scene-active-check"
                  style={{
                    position: "absolute",
                    top: 5,
                    right: 5,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 3,
                    paddingHorizontal: 7,
                    height: 20,
                    borderRadius: 999,
                    backgroundColor: theme.accent,
                  }}
                >
                  <Ionicons name="checkmark" size={12} color={theme.onAccent} />
                  <Text style={{ color: theme.onAccent, fontSize: 10, fontWeight: "800" }}>{room.t("activeBadge")}</Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function SceneThumb({ scene }: { scene: SceneAsset }) {
  if (Platform.OS === "web") {
    return (
      <img
        src={thumbWeb(scene)}
        alt={scene.name}
        data-testid={`scene-thumb-${scene.id}`}
        style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 42%" }}
      />
    );
  }
  return (
    <Image
      testID={`scene-thumb-${scene.id}`}
      source={scene.mobileSource ?? (typeof scene.source === "number" ? scene.source : { uri: String(scene.source) })}
      resizeMode="cover"
      style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]}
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
