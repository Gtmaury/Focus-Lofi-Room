import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

import { formatTimerDisplay } from "@/domain/timer";
import { useFocusRoom } from "@/providers/FocusRoomProvider";

import { HudPanel } from "./HudPanel";

export function TimerPanel() {
  const { scene, timer, displayMs, start, pause, reset, skip, setPreset, setCustomDurations } = useFocusRoom();
  const [customFocus, setCustomFocus] = useState(String(timer.focusMinutes));
  const [customBreak, setCustomBreak] = useState(String(timer.breakMinutes));

  return (
    <HudPanel accentColor={scene.accentColor} className="w-full max-w-[420px]">
      <Text className="text-center font-mono text-xs uppercase tracking-[3px]" style={{ color: scene.accentColor }}>
        {timer.phase === "focus" ? "Focus" : "Break"} · {timer.completedFocusSessions} done
      </Text>
      <Text
        testID="timer-display"
        className="mt-1 text-center font-mono text-6xl text-[#e8ffe8]"
        style={{ fontVariant: ["tabular-nums"] }}
      >
        {formatTimerDisplay(displayMs)}
      </Text>

      <View className="mt-3 flex-row flex-wrap justify-center gap-2">
        {(["25/5", "50/10", "custom"] as const).map((preset) => (
          <Pressable
            key={preset}
            testID={`preset-${preset.replace("/", "-")}`}
            onPress={() => setPreset(preset)}
            className="border-2 px-3 py-1"
            style={{
              borderColor: timer.preset === preset ? scene.accentColor : "rgba(255,255,255,0.2)",
              backgroundColor: timer.preset === preset ? `${scene.accentColor}33` : "transparent",
            }}
          >
            <Text className="font-mono text-xs text-white">{preset === "custom" ? "Custom" : preset}</Text>
          </Pressable>
        ))}
      </View>

      {timer.preset === "custom" ? (
        <View className="mt-3 flex-row items-center justify-center gap-2">
          <TextInput
            testID="custom-focus"
            value={customFocus}
            onChangeText={setCustomFocus}
            keyboardType="number-pad"
            className="w-16 rounded-md border border-white/20 px-2 py-1 text-center text-white"
          />
          <Text className="text-slate-300">/</Text>
          <TextInput
            testID="custom-break"
            value={customBreak}
            onChangeText={setCustomBreak}
            keyboardType="number-pad"
            className="w-16 rounded-md border border-white/20 px-2 py-1 text-center text-white"
          />
          <Pressable
            testID="apply-custom"
            onPress={() => setCustomDurations(Number(customFocus), Number(customBreak))}
            className="rounded-md px-3 py-1"
            style={{ backgroundColor: scene.accentColor }}
          >
            <Text className="text-xs font-semibold text-slate-950">Apply</Text>
          </Pressable>
        </View>
      ) : null}

      <View className="mt-4 flex-row flex-wrap justify-center gap-2">
        {timer.status === "running" ? (
          <Pressable testID="timer-pause" onPress={pause} className="border-2 border-[#d7ffe8] bg-[#d7ffe8] px-4 py-2">
            <Text className="font-mono font-semibold text-slate-950">Pause</Text>
          </Pressable>
        ) : (
          <Pressable testID="timer-start" onPress={start} className="border-2 border-[#d7ffe8] bg-[#d7ffe8] px-4 py-2">
            <Text className="font-mono font-semibold text-slate-950">{timer.status === "paused" ? "Resume" : "Start"}</Text>
          </Pressable>
        )}
        <Pressable testID="timer-reset" onPress={reset} className="border-2 border-white/40 px-4 py-2">
          <Text className="font-mono text-white">Reset</Text>
        </Pressable>
        <Pressable testID="timer-skip" onPress={skip} className="border-2 border-white/40 px-4 py-2">
          <Text className="font-mono text-white">Skip</Text>
        </Pressable>
      </View>
    </HudPanel>
  );
}
