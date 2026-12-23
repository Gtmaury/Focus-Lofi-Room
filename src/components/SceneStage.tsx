import { useEffect, useRef, useState } from "react";
import { Image, Platform, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from "react-native";

import { CrtOverlay } from "@/components/CrtOverlay";
import { SceneAmbientOverlay } from "@/components/SceneAmbientOverlay";
import { frameScene, type SceneFrame } from "@/domain/sceneFraming";
import type { SceneAsset } from "@/domain/types";
import { artRect } from "@/scenes/sceneMotion";
import { createSceneTransition, SCENE_FADE_MS, type SceneTransitionState } from "@/scenes/sceneTransition";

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
  const [transition, setTransition] = useState<SceneTransitionState<SceneAsset>>(() => ({
    current: scene,
    previous: null,
    visible: true,
  }));
  const controller = useRef<ReturnType<typeof createSceneTransition<SceneAsset>> | null>(null);
  controller.current ??= createSceneTransition(scene, setTransition);
  // Measured after mount, so static export and first client render agree.
  const [size, setSize] = useState({ width: 0, height: 0 });
  const portrait = usePortraitScene();

  useEffect(() => {
    controller.current?.show(scene, reducedMotion);
  }, [scene, reducedMotion]);

  useEffect(() => () => controller.current?.dispose(), []);

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize((current) => (current.width === width && current.height === height ? current : { width, height }));
  };

  const frame: SceneFrame = portrait ? frameScene(size.width, size.height) : { mode: "cover" };
  const { current, previous, visible } = transition;
  const layers = previous ? [previous, current] : [current];
  const art = artRect(size, frame, Platform.OS !== "web" ? 0.5 : portrait ? WEB_COVER_Y.portrait : WEB_COVER_Y.desktop);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="scene-stage" onLayout={onLayout}>
      {layers.map((item) => (
        <SceneLayer
          key={item.id}
          scene={item}
          opacity={item.id === current.id && !visible ? 0 : 1}
          reducedMotion={reducedMotion}
          portrait={portrait}
          frame={frame}
        />
      ))}
      {layers.map((item) => (
        <SceneAmbientOverlay
          key={item.id}
          sceneId={item.id}
          stage={size}
          art={art}
          shown={item.id === current.id ? visible : !visible}
          reducedMotion={reducedMotion}
        />
      ))}
      <CrtOverlay reducedMotion={reducedMotion} />
    </View>
  );
}

function SceneLayer({
  scene,
  opacity,
  reducedMotion,
  portrait,
  frame,
}: {
  scene: SceneAsset;
  opacity: number;
  reducedMotion: boolean;
  portrait: boolean;
  frame: SceneFrame;
}) {
  if (Platform.OS !== "web") {
    const asset = portrait ? scene.mobileSource ?? scene.source : scene.source;
    const source = typeof asset === "number" ? asset : { uri: String(asset) };
    if (frame.mode === "cover") {
      return <Image source={source} resizeMode="cover" style={[StyleSheet.absoluteFill, { opacity }]} />;
    }
    const art = { position: "absolute" as const, left: 0, width: frame.width, height: frame.height };
    return (
      <View style={[StyleSheet.absoluteFill, { opacity, overflow: "hidden" }]}>
        <Image source={source} resizeMode="cover" blurRadius={16} style={StyleSheet.absoluteFill} />
        <Image source={source} resizeMode="cover" blurRadius={8} style={[art, { top: frame.top - frame.height + 2, transform: [{ scaleY: -1 }] }]} />
        <Image source={source} resizeMode="cover" blurRadius={8} style={[art, { top: frame.top + frame.height - 2, transform: [{ scaleY: -1 }] }]} />
        <Image source={source} resizeMode="cover" style={[art, { top: frame.top }]} />
      </View>
    );
  }

  const src = portrait ? portraitWebSrc(scene) : desktopWebSrc(scene);
  return (
    <div
      data-testid={`scene-wallpaper-${scene.id}`}
      style={{
        position: "absolute",
        inset: 0,
        overflow: "hidden",
        opacity,
        transition: reducedMotion ? "none" : `opacity ${SCENE_FADE_MS - 60}ms ease`,
      }}
    >
      {frame.mode === "fit-width" ? (
        <>
          <img src={src} alt="" style={{ ...webCover, filter: "blur(28px)", transform: "scale(1.15)" }} />
          <img src={src} alt="" style={webMirror(frame, frame.top - frame.height + MIRROR_OVERLAP)} />
          <img src={src} alt="" style={webMirror(frame, frame.top + frame.height - MIRROR_OVERLAP)} />
        </>
      ) : null}
      <img
        data-testid={`scene-art-${scene.id}`}
        src={src}
        alt={scene.name}
        style={
          frame.mode === "fit-width"
            ? { position: "absolute", left: 0, top: frame.top, width: "100%", height: frame.height, objectFit: "cover" }
            : { ...webCover, objectPosition: `50% ${(portrait ? WEB_COVER_Y.portrait : WEB_COVER_Y.desktop) * 100}%` }
        }
      />
    </div>
  );
}

const WEB_COVER_Y = { portrait: 0.45, desktop: 0.48 };

/** CSS blur fades an element's own edges, so the mirrored copies reach under the art to hide that. */
const MIRROR_OVERLAP = 20;

const webCover = {
  position: "absolute" as const,
  inset: 0,
  width: "100%",
  height: "100%",
  objectFit: "cover" as const,
};

function webMirror(frame: { height: number }, top: number) {
  return {
    position: "absolute" as const,
    left: 0,
    top,
    width: "100%",
    height: frame.height,
    objectFit: "cover" as const,
    transform: "scaleY(-1)",
    filter: "blur(10px)",
  };
}
