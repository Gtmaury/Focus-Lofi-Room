import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, AppState, Easing, Platform } from "react-native";

import { isSceneId } from "@/scenes/sceneCatalog";
import { motionBox, SCENE_MOTION, sceneParticles, type AmbientMotionKind, type Particle, type Rect } from "@/scenes/sceneMotion";
import { SCENE_FADE_MS } from "@/scenes/sceneTransition";

const useNativeDriver = Platform.OS !== "web";

/** One trip across the box; the two clocks differ so particles do not move in step. */
const DURATION_MS: Record<AmbientMotionKind, [number, number]> = {
  bubbles: [7000, 9400],
  rain: [850, 1100],
  "light-streaks": [2400, 3400],
  sunbeams: [9000, 13000],
  embers: [4600, 6200],
  snow: [8000, 11000],
};

type Props = {
  sceneId: string;
  stage: { width: number; height: number };
  art: Rect;
  shown: boolean;
  reducedMotion: boolean;
};

/** Small looping particles over the scene art. Only transform and opacity animate. */
export function SceneAmbientOverlay({ sceneId, stage, art, shown, reducedMotion }: Props) {
  const motion = isSceneId(sceneId) ? SCENE_MOTION[sceneId] : null;
  const particles = useMemo(() => sceneParticles(motion?.density ?? 0), [motion]);
  const clocks = useRef([new Animated.Value(0), new Animated.Value(0)]).current;
  const fade = useRef(new Animated.Value(shown ? 1 : 0)).current;
  const [appActive, setAppActive] = useState(() => AppState.currentState !== "background");

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => setAppActive(state === "active"));
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!motion || reducedMotion || !appActive) return;
    const loops = clocks.map((clock, index) => {
      clock.setValue(0);
      return Animated.loop(
        Animated.timing(clock, { toValue: 1, duration: DURATION_MS[motion.kind][index], easing: Easing.linear, useNativeDriver }),
      );
    });
    loops.forEach((loop) => loop.start());
    return () => loops.forEach((loop) => loop.stop());
  }, [motion, reducedMotion, appActive, clocks]);

  useEffect(() => {
    const animation = Animated.timing(fade, { toValue: shown ? 1 : 0, duration: SCENE_FADE_MS - 60, useNativeDriver });
    animation.start();
    return () => animation.stop();
  }, [shown, fade]);

  if (!motion || reducedMotion || stage.width <= 0) return null;
  const box = motionBox(motion.region, art, stage);
  if (box.width <= 0 || box.height <= 0) return null;

  return (
    <Animated.View
      testID={`ambient-overlay-${sceneId}`}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      style={{ position: "absolute", left: box.x, top: box.y, width: box.width, height: box.height, overflow: "hidden", opacity: fade }}
    >
      {particles.map((particle, index) => (
        <Animated.View
          key={index}
          testID="ambient-particle"
          style={particleStyle(motion.kind, motion.tint, particle, box, Animated.modulo(Animated.add(clocks[particle.clock], particle.phase), 1))}
        />
      ))}
    </Animated.View>
  );
}

function particleStyle(
  kind: AmbientMotionKind,
  tint: string,
  { x, y, size }: Particle,
  box: Rect,
  progress: ReturnType<typeof Animated.modulo>,
) {
  const along = (from: number, to: number) => progress.interpolate({ inputRange: [0, 1], outputRange: [from, to] });
  const sway = (amount: number) =>
    progress.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, amount, 0, -amount, 0] });
  const fadeInOut = (peak: number) => progress.interpolate({ inputRange: [0, 0.15, 0.8, 1], outputRange: [0, peak, peak, 0] });
  const base = { position: "absolute" as const, left: x * box.width, top: 0, backgroundColor: tint };

  switch (kind) {
    case "rain": {
      const length = 10 + size * 12;
      return { ...base, width: 1.5, height: length, opacity: 0.3 + size * 0.3, transform: [{ translateY: along(-length, box.height) }] };
    }
    case "snow": {
      const side = 2 + Math.round(size * 2);
      return { ...base, width: side, height: side, opacity: 0.85, transform: [{ translateY: along(-side, box.height) }, { translateX: sway(5 + size * 6) }] };
    }
    case "bubbles": {
      const side = 4 + size * 6;
      return {
        ...base,
        backgroundColor: "transparent",
        borderColor: tint,
        borderWidth: 1,
        borderRadius: side / 2,
        width: side,
        height: side,
        opacity: fadeInOut(0.75),
        transform: [{ translateY: along(box.height, y * box.height * 0.4) }, { translateX: sway(3 + size * 5) }],
      };
    }
    case "embers": {
      const side = 3 + Math.round(size);
      return {
        ...base,
        width: side,
        height: side,
        opacity: fadeInOut(0.9),
        transform: [{ translateY: along(box.height, y * box.height * 0.5) }, { translateX: sway(4 + size * 8) }],
      };
    }
    case "light-streaks": {
      const width = 14 + size * 34;
      return {
        ...base,
        left: 0,
        top: (0.3 + y * 0.6) * box.height,
        width,
        height: 2,
        borderRadius: 1,
        opacity: fadeInOut(0.35 + size * 0.35),
        transform: [{ translateX: along(box.width, -width) }],
      };
    }
    case "sunbeams": {
      return {
        ...base,
        left: (0.1 + x * 0.75) * box.width,
        top: -box.height * 0.15,
        width: box.width * (0.05 + size * 0.07),
        height: box.height * 1.3,
        opacity: progress.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.02, 0.13, 0.02] }),
        transform: [{ translateX: along(-6, 6) }, { rotate: "22deg" }],
      };
    }
  }
}
