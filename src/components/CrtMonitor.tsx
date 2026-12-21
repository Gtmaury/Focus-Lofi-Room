import { type ReactNode } from "react";
import { Platform, StyleSheet, View } from "react-native";

import { COZY_THEME } from "@/theme/tokens";

export function CrtMonitor({
  children,
  scanlines,
  compact,
}: {
  children: ReactNode;
  accentColor?: string;
  scanlines: boolean;
  timerRunning?: boolean;
  compact: boolean;
}) {
  const bezel = compact ? 8 : 20;
  const radius = compact ? 12 : 20;

  return (
    <View
      testID="crt-monitor"
      style={[
        styles.shell,
        {
          padding: bezel,
          borderRadius: compact ? 12 : 18,
        },
      ]}
    >
      <View
        testID="crt-screen"
        style={[
          styles.screen,
          {
            borderRadius: radius,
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
              "repeating-linear-gradient(to bottom, rgba(27,19,14,0.14) 0px, rgba(27,19,14,0.14) 1px, transparent 1px, transparent 3px)",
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
            backgroundColor: "rgba(27,19,14,0.16)",
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
    backgroundColor: COZY_THEME.color.walnutLight,
    borderWidth: 1,
    borderColor: COZY_THEME.color.walnutDark,
    shadowColor: "#000",
    shadowOpacity: 0.4,
    shadowRadius: 16,
  },
  screen: {
    flex: 1,
    overflow: "hidden",
    backgroundColor: COZY_THEME.color.espresso,
    borderWidth: 1,
    borderColor: COZY_THEME.color.bronzeBorder,
  },
  vignette: {
    ...StyleSheet.absoluteFill,
    borderWidth: 14,
    borderColor: "rgba(27, 19, 14, 0.22)",
  },
  scanlines: {
    ...StyleSheet.absoluteFill,
    opacity: 0.5,
  },
});
