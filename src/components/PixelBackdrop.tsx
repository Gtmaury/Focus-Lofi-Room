import { Image, Platform, StyleSheet, View } from "react-native";

import type { SceneAsset } from "@/domain/types";

export function PixelBackdrop({ scene }: { scene: SceneAsset }) {
  const webSrc = typeof scene.source === "string" ? scene.source : `/scenes/${scene.id}.png`;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {Platform.OS === "web" ? (
        <img
          src={webSrc}
          alt={scene.name}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            imageRendering: "pixelated",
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
    backgroundColor: "rgba(6, 8, 18, 0.28)",
  },
});
