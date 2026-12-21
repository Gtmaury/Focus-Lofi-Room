import { useEffect, useRef, type ReactNode } from "react";
import { Animated, Platform, StyleSheet, View } from "react-native";

export function CrtMonitor({
  children,
  accentColor,
  scanlines,
  timerRunning,
  compact,
}: {
  children: ReactNode;
  accentColor: string;
  scanlines: boolean;
  timerRunning: boolean;
  compact: boolean;
}) {
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!timerRunning) {
      pulse.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.35, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, timerRunning]);

  const bezel = compact ? 8 : 22;
  const radius = compact ? 14 : 28;

  return (
    <View
      testID="crt-monitor"
      style={[
        styles.shell,
        {
          padding: bezel,
          borderRadius: compact ? 16 : 32,
        },
      ]}
    >
      <View style={styles.ledRow}>
        <Animated.View
          testID="crt-power-led"
          style={[
            styles.led,
            {
              backgroundColor: timerRunning ? "#7CFF6B" : "#C9A227",
              opacity: pulse,
              shadowColor: timerRunning ? "#7CFF6B" : "#C9A227",
            },
          ]}
        />
      </View>
      <View
        testID="crt-screen"
        style={[
          styles.screen,
          {
            borderRadius: radius,
            borderColor: `${accentColor}55`,
          },
        ]}
      >
        {children}
        <View pointerEvents="none" style={styles.vignette} />
        {scanlines ? <Scanlines /> : null}
      </View>
    </View>
  );
}

function Scanlines() {
  if (Platform.OS === "web") {
    return (
      <View
        testID="crt-scanlines"
        pointerEvents="none"
        style={[
          styles.scanlines,
          {
            backgroundImage:
              "repeating-linear-gradient(to bottom, rgba(0,0,0,0.16) 0px, rgba(0,0,0,0.16) 1px, transparent 1px, transparent 3px)",
          } as object,
        ]}
      />
    );
  }

  return (
    <View testID="crt-scanlines" pointerEvents="none" style={styles.scanlines}>
      {Array.from({ length: 90 }, (_, index) => (
        <View
          key={index}
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: index * 4,
            height: 1,
            backgroundColor: "rgba(0,0,0,0.18)",
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
    backgroundColor: "#1a1c22",
    borderWidth: 2,
    borderColor: "#2c3038",
    shadowColor: "#000",
    shadowOpacity: 0.45,
    shadowRadius: 18,
  },
  ledRow: {
    position: "absolute",
    right: 14,
    bottom: 8,
    zIndex: 4,
  },
  led: {
    width: 8,
    height: 8,
    borderRadius: 4,
    shadowOpacity: 0.9,
    shadowRadius: 6,
  },
  screen: {
    flex: 1,
    overflow: "hidden",
    backgroundColor: "#06110c",
    borderWidth: 2,
  },
  vignette: {
    ...StyleSheet.absoluteFill,
    borderWidth: 18,
    borderColor: "rgba(0,0,0,0.28)",
  },
  scanlines: {
    ...StyleSheet.absoluteFill,
    opacity: 0.55,
  },
});
