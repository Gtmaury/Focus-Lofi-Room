import { useEffect, useRef } from "react";
import { Animated, Platform, StyleSheet, View } from "react-native";

/**
 * Subtle edge-to-edge CRT treatment: a light corner vignette and a slow refresh band.
 * The pixel art stays bright — no scanline stack, no dark tint over the scene.
 */
export function CrtOverlay({ reducedMotion }: { reducedMotion: boolean }) {
  const roll = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    roll.setValue(0);
    if (reducedMotion) return;
    const loop = Animated.loop(
      Animated.timing(roll, {
        toValue: 1,
        duration: 7200,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [reducedMotion, roll]);

  const translateY = roll.interpolate({
    inputRange: [0, 1],
    outputRange: [-80, 1500],
  });

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} testID="crt-glow">
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.vignette]} testID="crt-vignette" />
      {reducedMotion ? null : (
        <Animated.View testID="crt-roll" style={[styles.roll, { transform: [{ translateY }] }]} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  vignette: {
    borderWidth: 28,
    borderColor: "rgba(6, 4, 10, 0.16)",
    ...(Platform.OS === "web"
      ? ({ boxShadow: "inset 0 0 90px rgba(6, 4, 10, 0.20)" } as object)
      : { shadowColor: "#06040a", shadowOpacity: 0.18, shadowRadius: 18 }),
  },
  roll: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 120,
    backgroundColor: "rgba(255, 226, 180, 0.045)",
  },
});
