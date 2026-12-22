import { useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";

const SCANLINE_PITCH = 3;
const SCANLINE_COUNT = 500;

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
      <View style={[StyleSheet.absoluteFill, styles.phosphor]} />
      <Scanlines />
      {reducedMotion ? null : (
        <Animated.View testID="crt-roll" style={[styles.roll, { transform: [{ translateY }] }]} />
      )}
    </View>
  );
}

function Scanlines() {
  return (
    <View testID="crt-scanlines" pointerEvents="none" style={[StyleSheet.absoluteFill, styles.scanlines]}>
      {Array.from({ length: SCANLINE_COUNT }, (_, index) => (
        <View
          key={index}
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: index * SCANLINE_PITCH,
            height: 1,
            backgroundColor: "rgba(4, 3, 10, 0.92)",
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  phosphor: {
    backgroundColor: "rgba(232, 150, 66, 0.10)",
  },
  roll: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 56,
    backgroundColor: "rgba(255, 214, 150, 0.14)",
  },
  scanlines: {
    opacity: 0.3,
  },
});
