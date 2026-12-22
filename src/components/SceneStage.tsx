import { useEffect, useState } from "react";
import { Image, Platform, StyleSheet, View } from "react-native";

import type { SceneAsset } from "@/domain/types";
import { COZY_DOCK_THEME } from "@/theme/tokens";

function sceneSrc(scene: SceneAsset): string {
  return scene.webAsset ?? (typeof scene.source === "string" ? scene.source : `/scenes/${scene.id}.webp`);
}

export function SceneStage({
  scene,
  crt,
  scanlines,
  reducedMotion,
}: {
  scene: SceneAsset;
  crt: boolean;
  scanlines: boolean;
  reducedMotion: boolean;
}) {
  const [current, setCurrent] = useState(scene);
  const [previous, setPrevious] = useState<SceneAsset | null>(null);
  const [fadeIn, setFadeIn] = useState(true);

  useEffect(() => {
    if (scene.id === current.id) return;
    setPrevious(current);
    setCurrent(scene);
    setFadeIn(reducedMotion);
    if (reducedMotion) {
      setPrevious(null);
      return;
    }
    const frame = requestAnimationFrame(() => setFadeIn(true));
    const done = setTimeout(() => setPrevious(null), 360);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(done);
    };
  }, [scene, current, reducedMotion]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="scene-stage">
      {previous ? <SceneImage scene={previous} opacity={fadeIn ? 0 : 1} reducedMotion={reducedMotion} /> : null}
      <SceneImage scene={current} opacity={fadeIn ? 1 : 0} reducedMotion={reducedMotion} />
      <View style={[StyleSheet.absoluteFill, styles.vignette]} />
      {crt ? <View testID="crt-glow" style={[StyleSheet.absoluteFill, styles.crt]} /> : null}
      {scanlines ? <View testID="crt-scanlines" style={[StyleSheet.absoluteFill, styles.scanlines]} /> : null}
    </View>
  );
}

function SceneImage({
  scene,
  opacity,
  reducedMotion,
}: {
  scene: SceneAsset;
  opacity: number;
  reducedMotion: boolean;
}) {
  if (Platform.OS !== "web") {
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Image
          source={typeof scene.source === "number" ? scene.source : { uri: String(scene.source) }}
          resizeMode="cover"
          style={[StyleSheet.absoluteFill, { opacity }]}
        />
      </View>
    );
  }
  return (
    <img
      className="scene-fade"
      data-testid={`scene-wallpaper-${scene.id}`}
      src={sceneSrc(scene)}
      alt={scene.name}
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        objectFit: "cover",
        opacity,
        transition: reducedMotion ? "none" : "opacity 350ms ease",
      }}
    />
  );
}

const styles = StyleSheet.create({
  vignette: {
    backgroundColor: "transparent",
    borderWidth: 48,
    borderColor: COZY_DOCK_THEME.vignetteEdge,
  },
  crt: {
    borderRadius: 18,
    borderWidth: 10,
    borderColor: "rgba(18, 13, 10, 0.18)",
    shadowColor: "#000",
    shadowOpacity: 0.35,
    shadowRadius: 24,
  },
  scanlines: {
    opacity: 0.28,
    backgroundImage:
      "repeating-linear-gradient(to bottom, rgba(18,13,10,0.18) 0px, rgba(18,13,10,0.18) 1px, transparent 1px, transparent 3px)",
  },
});
