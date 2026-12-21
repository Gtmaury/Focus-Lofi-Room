import { Image, Platform, StyleSheet, View } from "react-native";

import type { SceneAsset } from "@/domain/types";
import { COZY_THEME } from "@/theme/tokens";

export function PixelBackdrop({
  scene,
  visible,
}: {
  scene: SceneAsset;
  visible: boolean;
}) {
  if (!visible) {
    return <View style={[StyleSheet.absoluteFill, styles.terminal]} pointerEvents="none" />;
  }

  const webSrc =
    scene.webAsset ?? (typeof scene.source === "string" ? scene.source : `/scenes/${scene.id}.webp`);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {Platform.OS === "web" ? (
        <img
          src={webSrc}
          alt={scene.name}
          data-testid={`scene-wallpaper-${scene.id}`}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            imageRendering: "auto",
          }}
        />
      ) : (
        <Image
          source={typeof scene.source === "number" ? scene.source : { uri: scene.source }}
          resizeMode="cover"
          accessibilityLabel={scene.name}
          style={styles.image}
        />
      )}
      <View style={styles.scrim} />
    </View>
  );
}

const styles = StyleSheet.create({
  image: {
    width: "100%",
    height: "100%",
  },
  scrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: COZY_THEME.surface.backdropScrim,
  },
  terminal: {
    backgroundColor: COZY_THEME.color.espresso,
  },
});
