import type { ExpoConfig } from "expo/config";

// Invalid values throw so a Play upload never silently ships as versionCode 1.
function androidVersionCode(): number {
  const raw = process.env.ANDROID_VERSION_CODE?.trim();
  if (!raw) return 1;
  const code = Number(raw);
  if (!/^\d+$/.test(raw) || code < 1 || code > 2_100_000_000) {
    throw new Error(`ANDROID_VERSION_CODE must be an integer from 1 to 2100000000, got "${raw}"`);
  }
  return code;
}

const config: ExpoConfig = {
  name: "Focus Lofi Room",
  slug: "focus-lofi-room",
  version: "1.0.0",
  orientation: "default",
  icon: "./assets/icon.png",
  scheme: "focuslofiroom",
  userInterfaceStyle: "dark",
  ios: {
    supportsTablet: true,
    bundleIdentifier: "com.gtmaury.focuslofiroom",
  },
  android: {
    package: "com.gtmaury.focuslofiroom",
    versionCode: androidVersionCode(),
    adaptiveIcon: {
      backgroundColor: "#190F0D",
      foregroundImage: "./assets/adaptive-icon.png",
    },
    permissions: [
      "android.permission.FOREGROUND_SERVICE",
      "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK",
      "android.permission.POST_NOTIFICATIONS",
      "android.permission.WAKE_LOCK",
      "android.permission.VIBRATE",
      "android.permission.RECEIVE_BOOT_COMPLETED",
    ],
    blockedPermissions: [
      "android.permission.RECORD_AUDIO",
      "android.permission.SYSTEM_ALERT_WINDOW",
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.WRITE_EXTERNAL_STORAGE",
    ],
  },
  web: {
    bundler: "metro",
    output: "static",
    favicon: "./assets/favicon.png",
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
        backgroundColor: "#06070A",
      },
    ],
    [
      "expo-audio",
      {
        enableBackgroundPlayback: true,
        recordAudioAndroid: false,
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
