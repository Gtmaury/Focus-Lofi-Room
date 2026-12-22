import { useEffect, useState } from "react";
import { Image, Platform, StyleSheet, View } from "react-native";
import { useVideoPlayer, VideoView } from "expo-video";

import { CrtOverlay } from "@/components/CrtOverlay";
import type { SceneAsset } from "@/domain/types";
import { resolveScenePlayback, scenePoster } from "@/scenes/scenePlayback";
import { COZY_DOCK_THEME } from "@/theme/tokens";

function sceneSrc(scene: SceneAsset): string {
  return scene.webAsset ?? (typeof scene.source === "string" ? scene.source : `/scenes/${scene.id}.webp`);
}

function useOnline(): boolean {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    if (Platform.OS !== "web" || typeof navigator === "undefined") return;
    const sync = () => setOnline(navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  return online;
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
  const online = useOnline();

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
      {previous ? <SceneMedia scene={previous} opacity={fadeIn ? 0 : 1} reducedMotion={reducedMotion} online={online} /> : null}
      <SceneMedia scene={current} opacity={fadeIn ? 1 : 0} reducedMotion={reducedMotion} online={online} />
      <View style={[StyleSheet.absoluteFill, styles.vignette]} />
      <CrtOverlay crt={crt} scanlines={scanlines} reducedMotion={reducedMotion} />
    </View>
  );
}

function SceneMedia({
  scene,
  opacity,
  reducedMotion,
  online,
}: {
  scene: SceneAsset;
  opacity: number;
  reducedMotion: boolean;
  online: boolean;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [scene.id]);
  const playback = resolveScenePlayback(scene, { online, failed });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <ScenePoster scene={scene} opacity={opacity} reducedMotion={reducedMotion} />
      {playback.kind === "video" ? (
        Platform.OS === "web" ? (
          <WebSceneVideo
            scene={scene}
            videoUrl={playback.videoUrl ?? ""}
            cropScale={playback.cropScale}
            opacity={opacity}
            onFailed={() => setFailed(true)}
          />
        ) : (
          <NativeSceneVideo
            source={playback.videoSource ?? playback.videoUrl ?? ""}
            cropScale={playback.cropScale}
            opacity={opacity}
            onFailed={() => setFailed(true)}
          />
        )
      ) : null}
    </View>
  );
}

function ScenePoster({
  scene,
  opacity,
  reducedMotion,
}: {
  scene: SceneAsset;
  opacity: number;
  reducedMotion: boolean;
}) {
  const poster = scenePoster(scene);
  if (Platform.OS !== "web") {
    return (
      <Image
        source={typeof poster === "number" ? poster : { uri: String(poster) }}
        resizeMode="cover"
        style={[StyleSheet.absoluteFill, { opacity }]}
      />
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

function WebSceneVideo({
  scene,
  videoUrl,
  cropScale,
  opacity,
  onFailed,
}: {
  scene: SceneAsset;
  videoUrl: string;
  cropScale: number;
  opacity: number;
  onFailed: () => void;
}) {
  if (!videoUrl) return null;
  return (
    <video
      data-testid={`scene-video-${scene.id}`}
      src={videoUrl}
      poster={sceneSrc(scene)}
      autoPlay
      loop
      muted
      playsInline
      onError={onFailed}
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        objectFit: "cover",
        opacity,
        transform: `scale(${cropScale})`,
        pointerEvents: "none",
      }}
    />
  );
}

function NativeSceneVideo({
  source,
  cropScale,
  opacity,
  onFailed,
}: {
  source: number | string;
  cropScale: number;
  opacity: number;
  onFailed: () => void;
}) {
  const player = useVideoPlayer(source, (instance) => {
    instance.loop = true;
    instance.muted = true;
    instance.play();
  });

  useEffect(() => {
    const subscription = player.addListener("statusChange", ({ status }) => {
      if (status === "error") onFailed();
    });
    return () => subscription.remove();
  }, [player, onFailed]);

  return (
    <VideoView
      player={player}
      style={[StyleSheet.absoluteFill, { opacity, transform: [{ scale: cropScale }] }]}
      contentFit="cover"
      nativeControls={false}
      pointerEvents="none"
    />
  );
}

const styles = StyleSheet.create({
  vignette: {
    backgroundColor: "transparent",
    borderWidth: 48,
    borderColor: COZY_DOCK_THEME.vignetteEdge,
  },
});
