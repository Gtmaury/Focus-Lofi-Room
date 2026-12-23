import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { formatTimerDisplay } from "@/domain/timer";
import type { TimerMode } from "@/domain/types";
import { useFocusRoom } from "@/providers/FocusRoomProvider";
import { glassSurface } from "@/theme/glass";
import type { SceneTheme } from "@/theme/scenePalettes";
import { COZY_DOCK_THEME } from "@/theme/tokens";

const MODES: TimerMode[] = ["focus", "short", "long"];

export function PomodoroCard({
  theme,
  mobile,
  collapsed,
  onCollapse,
  onExpand,
}: {
  theme: SceneTheme;
  mobile: boolean;
  collapsed: boolean;
  onCollapse: () => void;
  onExpand: () => void;
}) {
  const room = useFocusRoom();
  const [customOpen, setCustomOpen] = useState(room.timer.preset === "custom");
  const [customFocus, setCustomFocus] = useState(String(room.timer.focusMinutes));
  const [customBreak, setCustomBreak] = useState(String(room.timer.breakMinutes));
  const running = room.timer.status === "running";
  const startLabel = running
    ? room.t("pause")
    : room.timer.status === "paused"
      ? room.t("resume")
      : room.t("start");

  if (collapsed) {
    return (
      <View
        testID="pomodoro-collapsed"
        style={[glassSurface(theme), { flexDirection: "row", alignItems: "center", gap: 10, padding: 12 }]}
      >
        <Text testID="timer-display" style={[digits, { fontSize: 28, flex: 1 }]}>
          {formatTimerDisplay(room.displayMs)}
        </Text>
        <Pressable
          testID={running ? "timer-pause" : "timer-start"}
          accessibilityLabel={startLabel}
          onPress={running ? room.pause : room.start}
          style={[circle(46), { backgroundColor: theme.accent, borderColor: theme.accent }]}
        >
          <Ionicons name={running ? "pause" : "play"} size={20} color={theme.onAccent} />
        </Pressable>
        <Pressable
          testID="timer-expand"
          accessibilityLabel={room.t("expandTimer")}
          onPress={onExpand}
          style={[circle(46), { borderColor: COZY_DOCK_THEME.borderBronze }]}
        >
          <Ionicons name="chevron-down" size={20} color={COZY_DOCK_THEME.textPrimary} />
        </Pressable>
      </View>
    );
  }

  return (
    <View testID="pomodoro-expanded" style={[glassSurface(theme), { padding: mobile ? 14 : 18, gap: mobile ? 10 : 14 }]}>
      <View
        style={{
          flexDirection: "row",
          backgroundColor: "rgba(18, 13, 11, 0.72)",
          borderRadius: 999,
          padding: 3,
          gap: 3,
          height: mobile ? 42 : 48,
        }}
      >
        {MODES.map((mode) => {
          const active = room.mode === mode;
          return (
            <Pressable
              key={mode}
              testID={`mode-${mode}`}
              accessibilityLabel={room.t(mode === "focus" ? "modeFocus" : mode === "short" ? "modeShort" : "modeLong")}
              onPress={() => {
                setCustomOpen(false);
                room.setMode(mode);
              }}
              style={{
                flex: 1,
                borderRadius: 999,
                alignItems: "center",
                justifyContent: "center",
                borderWidth: 1,
                borderColor: active ? theme.accentBorder : "transparent",
                backgroundColor: active ? theme.accentFill : "transparent",
              }}
            >
              <Text
                numberOfLines={1}
                style={{ color: active ? theme.accent : COZY_DOCK_THEME.textMuted, fontSize: 12, fontWeight: "700" }}
              >
                {room.t(mode === "focus" ? "modeFocus" : mode === "short" ? "modeShort" : "modeLong")}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text testID="timer-display" style={[digits, { textAlign: "center", fontSize: mobile ? 52 : 56 }]}>
        {formatTimerDisplay(room.displayMs)}
      </Text>

      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Pressable
          testID={running ? "timer-pause" : "timer-start"}
          accessibilityLabel={startLabel}
          onPress={running ? room.pause : room.start}
          style={{
            flex: 1,
            height: 50,
            borderRadius: 999,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            backgroundColor: theme.accent,
          }}
        >
          <Ionicons name={running ? "pause" : "play"} size={18} color={theme.onAccent} />
          <Text style={{ color: theme.onAccent, fontWeight: "700", fontSize: 15 }}>{startLabel}</Text>
        </Pressable>
        <Pressable
          testID="timer-reset"
          accessibilityLabel={room.t("reset")}
          onPress={room.reset}
          style={[circle(50), { borderColor: COZY_DOCK_THEME.borderBronze }]}
        >
          <Ionicons name="refresh" size={21} color={COZY_DOCK_THEME.textPrimary} />
        </Pressable>
        <Pressable
          testID="timer-skip"
          accessibilityLabel={room.t("skip")}
          onPress={room.skip}
          style={[circle(50), { borderColor: COZY_DOCK_THEME.borderBronze }]}
        >
          <Ionicons name="play-skip-forward" size={21} color={COZY_DOCK_THEME.textPrimary} />
        </Pressable>
        <Pressable
          testID="timer-collapse"
          accessibilityLabel={room.t("collapseTimer")}
          onPress={onCollapse}
          style={[circle(50), { borderColor: COZY_DOCK_THEME.borderBronze }]}
        >
          <Ionicons name="chevron-up" size={21} color={COZY_DOCK_THEME.textPrimary} />
        </Pressable>
      </View>

      <Pressable
        testID="preset-custom"
        onPress={() => {
          // Opening the custom panel never touches a running timer; Apply commits the values.
          setCustomOpen((open) => !open);
          setCustomFocus(String(room.timer.focusMinutes));
          setCustomBreak(String(room.timer.breakMinutes));
        }}
        style={{ alignSelf: "center", paddingHorizontal: 10, paddingVertical: 4 }}
      >
        <Text
          className="preset-label"
          style={{ color: room.timer.preset === "custom" ? theme.accent : COZY_DOCK_THEME.textMuted, fontSize: 11 }}
        >
          {room.t("custom")}
        </Text>
      </Pressable>

      {customOpen ? (
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}>
          <TextInput
            testID="custom-focus"
            value={customFocus}
            onChangeText={setCustomFocus}
            keyboardType="number-pad"
            style={miniInput}
          />
          <Text style={{ color: COZY_DOCK_THEME.textMuted }}>/</Text>
          <TextInput
            testID="custom-break"
            value={customBreak}
            onChangeText={setCustomBreak}
            keyboardType="number-pad"
            style={miniInput}
          />
          <Pressable
            testID="apply-custom"
            onPress={() => {
              room.setCustomDurations(Number(customFocus), Number(customBreak));
              setCustomOpen(false);
            }}
            style={{ height: 40, paddingHorizontal: 16, borderRadius: 999, backgroundColor: theme.accent, justifyContent: "center" }}
          >
            <Text style={{ color: theme.onAccent, fontWeight: "700", fontSize: 13 }}>{room.t("apply")}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

function circle(size: number) {
  return {
    width: size,
    height: size,
    borderRadius: size / 2,
    borderWidth: 1,
    backgroundColor: "rgba(26, 19, 17, 0.72)",
    alignItems: "center" as const,
    justifyContent: "center" as const,
  };
}

const digits = {
  color: COZY_DOCK_THEME.textPrimary,
  fontSize: 60,
  fontVariant: ["tabular-nums"] as ("tabular-nums")[],
  letterSpacing: 1,
  fontWeight: "700" as const,
};

const miniInput = {
  width: 56,
  minHeight: 40,
  color: COZY_DOCK_THEME.textPrimary,
  borderWidth: 1,
  borderColor: COZY_DOCK_THEME.borderBronze,
  borderRadius: 12,
  paddingHorizontal: 8,
  backgroundColor: "rgba(26, 19, 17, 0.86)",
  textAlign: "center" as const,
};
