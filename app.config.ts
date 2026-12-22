import type { ExpoConfig } from "expo/config";

const config: ExpoConfig = {
  name: "Focus Lofi Room",
  slug: "focus-lofi-room",
  version: "1.0.0",
  orientation: "default",
  icon: "./assets/images/icon.png",
  scheme: "focuslofiroom",
  userInterfaceStyle: "dark",
  ios: {
    supportsTablet: true,
    bundleIdentifier: "com.gtmaury.focuslofiroom",
  },
  android: {
    package: "com.gtmaury.focuslofiroom",
    adaptiveIcon: {
      backgroundColor: "#0C0E20",
      foregroundImage: "./assets/images/android-icon-foreground.png",
      backgroundImage: "./assets/images/android-icon-background.png",
      monochromeImage: "./assets/images/android-icon-monochrome.png",
    },
    permissions: [
      "android.permission.FOREGROUND_SERVICE",
      "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK",
      "android.permission.POST_NOTIFICATIONS",
      "android.permission.WAKE_LOCK",
      "android.permission.VIBRATE",
      "android.permission.RECEIVE_BOOT_COMPLETED",
    ],
  },
  web: {
    bundler: "metro",
    output: "static",
    favicon: "./assets/images/favicon.png",
    name: "Focus Lofi Room",
    shortName: "Focus Lofi",
    description:
      "A free 16-bit pixel-art lofi focus room with a Pomodoro timer, ambient mixer, and local tasks.",
  },
  plugins: [
    "expo-router",
    [
      "expo-splash-screen",
      {
        backgroundColor: "#0C0E20",
        image: "./assets/images/splash-icon.png",
        imageWidth: 120,
      },
    ],
    [
      "expo-audio",
      {
        enableBackgroundPlayback: true,
      },
    ],
    "expo-asset",
    [
      "expo-navigation-bar",
      {
        style: "light",
        enforceContrast: false,
      },
    ],
    [
      "expo-notifications",
      {
        sounds: [],
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    eas: {
      projectId: "focus-lofi-room",
    },
  },
};

export default config;
