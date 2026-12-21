import { useEffect, useRef } from "react";
import { Animated, Text, View } from "react-native";

import { COZY_THEME } from "@/theme/tokens";

export function StatusLed({ running }: { running: boolean }) {
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!running) {
      pulse.setValue(0.7);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.45, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, running]);

  return (
    <View className="flex-row items-center gap-2" testID="system-status">
      <Animated.View
        testID="crt-power-led"
        style={{
          width: 8,
          height: 8,
          borderRadius: 8,
          backgroundColor: running ? COZY_THEME.color.amber : "#8A6230",
          opacity: pulse,
          shadowColor: COZY_THEME.color.amber,
          shadowOpacity: running ? 0.9 : 0.25,
          shadowRadius: running ? 8 : 2,
        }}
      />
      <Text className="font-mono text-[10px] uppercase tracking-[1px]" style={{ color: COZY_THEME.color.sand }}>
        {running ? "System Running" : "System Idle"}
      </Text>
    </View>
  );
}
