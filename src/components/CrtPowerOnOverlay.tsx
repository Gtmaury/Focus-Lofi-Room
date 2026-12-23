import * as SplashScreen from "expo-splash-screen";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, useWindowDimensions, View } from "react-native";

import { CRT_INTRO_BG, CRT_INTRO_PHASE_START, CRT_INTRO_TOTAL_MS } from "@/domain/crtIntro";

const useNativeDriver = Platform.OS !== "web";
const BEAM = "#FFF4DC";

/** Module state lasts as long as the JS runtime, so the intro plays once per cold start. */
let played = false;

async function prefersReducedMotion(): Promise<boolean> {
  if (Platform.OS === "web") return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  return AccessibilityInfo.isReduceMotionEnabled().catch(() => false);
}

/** A CRT switching on: black, a bright center beam, then the picture opens with a warm bloom. */
export function CrtPowerOnOverlay() {
  const [visible, setVisible] = useState(() => !played);
  const [mounted, setMounted] = useState(false);
  const [running, setRunning] = useState(false);
  const elapsed = useRef(new Animated.Value(0)).current;
  const { height } = useWindowDimensions();

  useEffect(() => {
    if (!visible) return;
    // The intro must never stay on screen, whatever happens to layout or animation callbacks.
    const failsafe = setTimeout(() => {
      played = true;
      setVisible(false);
      void SplashScreen.hideAsync();
    }, 3000);
    return () => clearTimeout(failsafe);
  }, [visible]);

  useEffect(() => {
    if (!visible || !mounted) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = () => {
      if (cancelled) return;
      played = true;
      setVisible(false);
    };
    void prefersReducedMotion().then(async (reduced) => {
      // The black layer is on screen, so the native splash can go without showing the room.
      await SplashScreen.hideAsync();
      if (cancelled) return;
      if (reduced) return finish();
      setRunning(true);
      Animated.timing(elapsed, { toValue: CRT_INTRO_TOTAL_MS, duration: CRT_INTRO_TOTAL_MS, easing: Easing.linear, useNativeDriver }).start(finish);
      timer = setTimeout(finish, CRT_INTRO_TOTAL_MS + 80);
    });
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [visible, mounted, elapsed]);

  if (!visible) return null;

  const { beam, expand, bloom, done } = CRT_INTRO_PHASE_START;
  const at = (inputRange: number[], outputRange: number[]) => elapsed.interpolate({ inputRange, outputRange, extrapolate: "clamp" });
  const open = (direction: 1 | -1) => at([expand, bloom], [0, (direction * height) / 2 + direction * 80]);

  return (
    <View testID="crt-intro" pointerEvents="none" onLayout={() => setMounted(true)} style={[StyleSheet.absoluteFill, styles.top]}>
      {running ? <View testID="crt-intro-running" /> : null}
      <Animated.View style={[styles.half, { top: 0, transform: [{ translateY: open(-1) }] }]} />
      <Animated.View style={[styles.half, { bottom: 0, transform: [{ translateY: open(1) }] }]} />
      <Animated.View
        style={[StyleSheet.absoluteFill, { backgroundColor: "#FFC980", opacity: at([(expand + bloom) / 2, bloom, done], [0, 0.28, 0]) }]}
      />
      <Animated.View
        style={[
          styles.beam,
          {
            opacity: at([beam - 1, beam, expand, expand + 110], [0, 1, 1, 0]),
            transform: [{ scaleX: at([beam, expand], [0.02, 1]) }, { scaleY: at([expand, expand + 110], [1, 6]) }],
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  top: { zIndex: 1000, elevation: 1000 },
  half: { position: "absolute", left: 0, right: 0, height: "50.5%", backgroundColor: CRT_INTRO_BG },
  beam: {
    position: "absolute",
    left: 0,
    right: 0,
    top: "50%",
    marginTop: -1.5,
    height: 3,
    backgroundColor: BEAM,
    ...(Platform.OS === "web" ? ({ boxShadow: `0 0 14px 4px rgba(255, 214, 150, 0.85)` } as object) : null),
  },
});
