import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import type { DockPopover } from "@/domain/ui";
import { accentGlow, glassSurface } from "@/theme/glass";
import type { SceneTheme } from "@/theme/scenePalettes";
import { COZY_DOCK_THEME } from "@/theme/tokens";

type Tab = { id: DockPopover; icon: "images-outline" | "options-outline" | "checkbox-outline"; label: string };

export function StitchDock({
  theme,
  tabs,
  active,
  muted,
  muteLabel,
  badge,
  onTab,
  onToggleMute,
  onLayout,
}: {
  theme: SceneTheme;
  tabs: Tab[];
  active: DockPopover | null;
  muted: boolean;
  muteLabel: string;
  badge?: number;
  onTab: (id: DockPopover) => void;
  onToggleMute: () => void;
  onLayout: (height: number) => void;
}) {
  return (
    <View
      testID="bottom-dock"
      onLayout={(event) => onLayout(event.nativeEvent.layout.height)}
      style={[
        glassSurface(theme, 28),
        {
          flexDirection: "row",
          alignItems: "center",
          paddingHorizontal: 6,
          paddingVertical: 6,
          gap: 2,
        },
      ]}
    >
      <View style={{ flex: 1, flexDirection: "row", alignItems: "center" }}>
        {tabs.map((tab) => {
          const selected = active === tab.id;
          return (
            <Pressable
              key={tab.id}
              testID={`dock-${tab.id}`}
              accessibilityLabel={tab.label}
              onPress={() => onTab(tab.id)}
              style={{
                flex: 1,
                height: 56,
                alignItems: "center",
                justifyContent: "center",
                gap: 3,
                borderRadius: 20,
              }}
            >
              <View>
                <Ionicons
                  name={tab.icon}
                  size={22}
                  color={selected ? theme.accent : COZY_DOCK_THEME.textMuted}
                  style={selected ? (accentGlow(theme.accent, 8) as object) : undefined}
                />
                {tab.id === "tasks" && badge ? (
                  <View
                    style={{
                      position: "absolute",
                      top: -5,
                      right: -9,
                      minWidth: 15,
                      height: 15,
                      borderRadius: 8,
                      paddingHorizontal: 3,
                      backgroundColor: theme.accent,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text style={{ color: theme.onAccent, fontSize: 9, fontWeight: "700" }}>{badge}</Text>
                  </View>
                ) : null}
              </View>
              <Text style={{ color: selected ? theme.accent : COZY_DOCK_THEME.textMuted, fontSize: 11, fontWeight: selected ? "700" : "500" }}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={{ width: 1, height: 30, backgroundColor: "rgba(245, 236, 226, 0.14)", marginHorizontal: 4 }} />

      <Pressable
        testID="master-mute"
        accessibilityLabel={muteLabel}
        onPress={onToggleMute}
        style={{ width: 62, height: 56, alignItems: "center", justifyContent: "center", gap: 3 }}
      >
        <Ionicons
          name={muted ? "volume-mute" : "volume-high"}
          size={22}
          color={muted ? theme.accent : COZY_DOCK_THEME.textMuted}
          style={muted ? (accentGlow(theme.accent, 8) as object) : undefined}
        />
        <Text style={{ color: muted ? theme.accent : COZY_DOCK_THEME.textMuted, fontSize: 11, fontWeight: muted ? "700" : "500" }}>
          {muteLabel}
        </Text>
      </Pressable>
    </View>
  );
}
