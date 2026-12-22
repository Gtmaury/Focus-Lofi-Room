import { useEffect, useState } from "react";
import { Image, Platform, StyleSheet, useWindowDimensions, View } from "react-native";

import { CrtOverlay } from "@/components/CrtOverlay";
import type { SceneAsset } from "@/domain/types";

/** Portrait art (9:16) is used on native and narrow/portrait web viewports. */
export function usePortraitScene(): boolean {
  const { width, height } = useWindowDimensions();
  if (Platform.OS !== "web") return true;
  return height > width || width < 768;
}

function desktopWebSrc(scene: SceneAsset): string {
  return scene.webAsset ?? scene.mobileWebAsset ?? `/scenes/mobile/${scene.id}.webp`;
}

function portraitWebSrc(scene: SceneAsset): string {
  return scene.mobileWebAsset ?? scene.webAsset ?? `/scenes/mobile/${scene.id}.webp`;
}

export function SceneStage({
  scene,
  reducedMotion,
}: {
  scene: SceneAsset;
  reducedMotion: boolean;
}) {
  const [current, setCurrent] = useState(scene);
  const [previous, setPrevious] = useState<SceneAsset | null>(null);
  const [fadeIn, setFadeIn] = useState(true);
  const portrait = usePortraitScene();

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
      {previous ? <SceneArt scene={previous} opacity={fadeIn ? 0 : 1} reducedMotion={reducedMotion} portrait={portrait} /> : null}
      <SceneArt scene={current} opacity={fadeIn ? 1 : 0} reducedMotion={reducedMotion} portrait={portrait} />
      <CrtOverlay reducedMotion={reducedMotion} />
    </View>
  );
}

function SceneArt({
  scene,
  opacity,
  reducedMotion,
  portrait,
}: {
  scene: SceneAsset;
  opacity: number;
  reducedMotion: boolean;
  portrait: boolean;
}) {
  if (Platform.OS !== "web") {
    const source = portrait
      ? scene.mobileSource ?? scene.source
      : scene.source;
    return (
      <Image
        source={typeof source === "number" ? source : { uri: String(source) }}
        resizeMode="cover"
        style={[StyleSheet.absoluteFill, { opacity }]}
      />
    );
  }

  const src = portrait ? portraitWebSrc(scene) : desktopWebSrc(scene);
  return (
    <img
      className="scene-fade"
      data-testid={`scene-wallpaper-${scene.id}`}
      src={src}
      alt={scene.name}
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        objectFit: "cover",
        objectPosition: portrait ? "50% 45%" : "50% 48%",
        opacity,
        transition: reducedMotion ? "none" : "opacity 350ms ease",
      }}
    />
  );
}
