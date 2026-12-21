import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

import { formatTimerDisplay } from "@/domain/timer";
import { useFocusRoom } from "@/providers/FocusRoomProvider";
import { COZY_THEME } from "@/theme/tokens";

import { HudPanel } from "./HudPanel";

export function TimerPanel() {
  const { timer, displayMs, start, pause, reset, skip, setPreset, setCustomDurations } = useFocusRoom();
  const [customFocus, setCustomFocus] = useState(String(timer.focusMinutes));
  const [customBreak, setCustomBreak] = useState(String(timer.breakMinutes));

  return (
    <HudPanel variant="timer" className="w-full max-w-[420px]">
      <Text
        className="text-center font-mono text-xs uppercase tracking-[3px]"
        style={{ color: COZY_THEME.color.sand }}
      >
        {timer.phase === "focus" ? "Focus" : "Break"} · {timer.completedFocusSessions} done
      </Text>
      <Text
        testID="timer-display"
        className="mt-1 text-center font-mono text-6xl"
        style={{ fontVariant: ["tabular-nums"], color: COZY_THEME.color.parchment }}
      >
        {formatTimerDisplay(displayMs)}
      </Text>

      <View className="mt-3 flex-row flex-wrap justify-center gap-2">
        {(["25/5", "50/10", "custom"] as const).map((preset) => {
          const active = timer.preset === preset;
          return (
            <Pressable
              key={preset}
              testID={`preset-${preset.replace("/", "-")}`}
              onPress={() => setPreset(preset)}
              className="px-3 py-1"
              style={{
                borderRadius: COZY_THEME.radius.control,
                borderWidth: 1,
                borderColor: active ? COZY_THEME.color.amber : COZY_THEME.color.bronzeBorder,
                backgroundColor: active ? COZY_THEME.color.amberTint : "transparent",
              }}
            >
              <Text className="font-mono text-xs" style={{ color: COZY_THEME.color.parchment }}>
                {preset === "custom" ? "Custom" : preset}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {timer.preset === "custom" ? (
        <View className="mt-3 flex-row items-center justify-center gap-2">
          <TextInput
            testID="custom-focus"
            value={customFocus}
            onChangeText={setCustomFocus}
            keyboardType="number-pad"
            className="w-16 px-2 py-1 text-center font-mono"
            placeholderTextColor={COZY_THEME.color.sand}
            style={{
              color: COZY_THEME.color.parchment,
              backgroundColor: COZY_THEME.color.espresso,
              borderRadius: COZY_THEME.radius.control,
              borderWidth: 1,
              borderColor: COZY_THEME.color.bronzeBorder,
            }}
          />
          <Text style={{ color: COZY_THEME.color.sand }}>/</Text>
          <TextInput
            testID="custom-break"
            value={customBreak}
            onChangeText={setCustomBreak}
            keyboardType="number-pad"
            className="w-16 px-2 py-1 text-center font-mono"
            placeholderTextColor={COZY_THEME.color.sand}
            style={{
              color: COZY_THEME.color.parchment,
              backgroundColor: COZY_THEME.color.espresso,
              borderRadius: COZY_THEME.radius.control,
              borderWidth: 1,
              borderColor: COZY_THEME.color.bronzeBorder,
            }}
          />
          <Pressable
            testID="apply-custom"
            onPress={() => setCustomDurations(Number(customFocus), Number(customBreak))}
            className="px-3 py-1"
            style={{
              backgroundColor: COZY_THEME.color.amber,
              borderRadius: COZY_THEME.radius.control,
            }}
          >
            <Text className="font-mono text-xs font-bold uppercase" style={{ color: COZY_THEME.color.espresso }}>
              Apply
            </Text>
          </Pressable>
        </View>
      ) : null}

      <View className="mt-4 flex-row flex-wrap justify-center gap-2">
        {timer.status === "running" ? (
          <Pressable
            testID="timer-pause"
            onPress={pause}
            className="px-4 py-2"
            style={{
              backgroundColor: COZY_THEME.color.amber,
              borderRadius: COZY_THEME.radius.control,
              shadowColor: COZY_THEME.color.amber,
              shadowOpacity: 0.45,
              shadowRadius: 10,
            }}
          >
            <Text className="font-mono font-bold uppercase" style={{ color: COZY_THEME.color.espresso }}>
              Pause
            </Text>
          </Pressable>
        ) : (
          <Pressable
            testID="timer-start"
            onPress={start}
            className="px-4 py-2"
            style={{
              backgroundColor: COZY_THEME.color.amber,
              borderRadius: COZY_THEME.radius.control,
              shadowColor: COZY_THEME.color.amber,
              shadowOpacity: 0.45,
              shadowRadius: 10,
            }}
          >
            <Text className="font-mono font-bold uppercase" style={{ color: COZY_THEME.color.espresso }}>
              {timer.status === "paused" ? "Resume" : "Start"}
            </Text>
          </Pressable>
        )}
        <Pressable
          testID="timer-reset"
          onPress={reset}
          className="px-4 py-2"
          style={{
            borderRadius: COZY_THEME.radius.control,
            borderWidth: 1,
            borderColor: COZY_THEME.color.bronzeBorder,
            backgroundColor: COZY_THEME.color.bronzeTint,
          }}
        >
          <Text className="font-mono uppercase" style={{ color: COZY_THEME.color.parchment }}>
            Reset
          </Text>
        </Pressable>
        <Pressable
          testID="timer-skip"
          onPress={skip}
          className="px-4 py-2"
          style={{
            borderRadius: COZY_THEME.radius.control,
            borderWidth: 1,
            borderColor: COZY_THEME.color.bronzeBorder,
            backgroundColor: COZY_THEME.color.bronzeTint,
          }}
        >
          <Text className="font-mono uppercase" style={{ color: COZY_THEME.color.parchment }}>
            Skip
          </Text>
        </Pressable>
      </View>
    </HudPanel>
  );
}
