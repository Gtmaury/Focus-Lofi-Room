import { useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";

export function CrtOverlay({
  crt,
  scanlines,
  reducedMotion,
}: {
  crt: boolean;
  scanlines: boolean;
  reducedMotion: boolean;
}) {
  const roll = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    roll.setValue(0);
    if (!crt || reducedMotion) return;
    const loop = Animated.loop(
      Animated.timing(roll, {
        toValue: 1,
        duration: 7200,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [crt, reducedMotion, roll]);

  const translateY = roll.interpolate({
    inputRange: [0, 1],
    outputRange: [-80, 1400],
  });

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {crt ? (
        <View testID="crt-glow" pointerEvents="none" style={StyleSheet.absoluteFill}>
          <View style={[StyleSheet.absoluteFill, styles.phosphor]} />
          <View style={[styles.chroma, styles.chromaLeft]} />
          <View style={[styles.chroma, styles.chromaRight]} />
          <View style={[styles.corner, styles.cornerTL]} />
          <View style={[styles.corner, styles.cornerTR]} />
          <View style={[styles.corner, styles.cornerBL]} />
          <View style={[styles.corner, styles.cornerBR]} />
          <View style={[StyleSheet.absoluteFill, styles.bezel]} />
          <View style={[StyleSheet.absoluteFill, styles.glassSheen]} />
          {reducedMotion ? null : (
            <Animated.View
              testID="crt-roll"
              style={[styles.roll, { transform: [{ translateY }] }]}
            />
          )}
        </View>
      ) : null}
      {scanlines ? <Scanlines /> : null}
    </View>
  );
}

function Scanlines() {
  const pitch = 3;
  const count = 480;
  return (
    <View testID="crt-scanlines" pointerEvents="none" style={[StyleSheet.absoluteFill, styles.scanlines]}>
      {Array.from({ length: count }, (_, index) => (
        <View
          key={index}
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: index * pitch,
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
    backgroundColor: "rgba(232, 150, 66, 0.12)",
  },
  chroma: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: 18,
  },
  chromaLeft: {
    left: 0,
    backgroundColor: "rgba(80, 220, 230, 0.16)",
  },
  chromaRight: {
    right: 0,
    backgroundColor: "rgba(230, 90, 160, 0.14)",
  },
  corner: {
    position: "absolute",
    width: 150,
    height: 150,
    backgroundColor: "rgba(4, 2, 12, 0.42)",
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderBottomRightRadius: 150,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderBottomLeftRadius: 150,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderTopRightRadius: 150,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderTopLeftRadius: 150,
  },
  bezel: {
    borderRadius: 34,
    borderWidth: 16,
    borderColor: "rgba(5, 3, 12, 0.94)",
  },
  glassSheen: {
    margin: 14,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: "rgba(242, 176, 94, 0.34)",
  },
  roll: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 56,
    backgroundColor: "rgba(255, 214, 150, 0.16)",
  },
  scanlines: {
    opacity: 0.3,
  },
});
