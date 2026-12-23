import { afterEach, describe, expect, it, vi } from "vitest";

import config from "../app.config";
import { CRT_INTRO_BG } from "../src/domain/crtIntro";

const REQUIRED_PERMISSIONS = [
  "android.permission.FOREGROUND_SERVICE",
  "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK",
  "android.permission.POST_NOTIFICATIONS",
  "android.permission.WAKE_LOCK",
  "android.permission.VIBRATE",
  "android.permission.RECEIVE_BOOT_COMPLETED",
];

const BLOCKED_PERMISSIONS = [
  "android.permission.RECORD_AUDIO",
  "android.permission.SYSTEM_ALERT_WINDOW",
  "android.permission.READ_EXTERNAL_STORAGE",
  "android.permission.WRITE_EXTERNAL_STORAGE",
];

afterEach(() => vi.unstubAllEnvs());

describe("Android permission config", () => {
  it("blocks microphone, overlay, and external storage permissions so Play review sees only used ones", () => {
    expect(config.android?.blockedPermissions).toEqual(BLOCKED_PERMISSIONS);
  });

  it("keeps the playback, notification, and boot permissions the app relies on", () => {
    for (const permission of REQUIRED_PERMISSIONS) {
      expect(config.android?.permissions).toContain(permission);
    }
    expect(config.android?.permissions).not.toContain("android.permission.RECORD_AUDIO");
  });

  it("turns off microphone recording in the expo-audio plugin while keeping background playback", () => {
    const audioPlugin = config.plugins?.find(
      (plugin): plugin is [string, Record<string, unknown>] => Array.isArray(plugin) && plugin[0] === "expo-audio",
    );
    expect(audioPlugin).toBeTruthy();
    expect(audioPlugin?.[1]).toMatchObject({ enableBackgroundPlayback: true, recordAudioAndroid: false });
  });

  it("uses a solid near-black splash with no logo image", () => {
    const splash = config.plugins?.find(
      (plugin): plugin is [string, Record<string, unknown>] => Array.isArray(plugin) && plugin[0] === "expo-splash-screen",
    );
    expect(splash?.[1]).toEqual({ backgroundColor: CRT_INTRO_BG });
  });

  it("takes versionCode from ANDROID_VERSION_CODE, defaults to 1, and rejects invalid values", async () => {
    const versionCodeFor = async (value: string) => {
      vi.stubEnv("ANDROID_VERSION_CODE", value);
      vi.resetModules();
      return (await import("../app.config")).default.android?.versionCode;
    };
    expect(await versionCodeFor("")).toBe(1);
    expect(await versionCodeFor("7")).toBe(7);
    for (const bad of ["0", "-1", "1.5", "1e3", "abc", "2100000001"]) {
      await expect(versionCodeFor(bad)).rejects.toThrow("ANDROID_VERSION_CODE");
    }
  });

  it("keeps the adaptive icon and package untouched", () => {
    expect(config.android?.package).toBe("com.gtmaury.focuslofiroom");
    expect(config.android?.adaptiveIcon).toMatchObject({
      backgroundColor: "#190F0D",
      foregroundImage: "./assets/adaptive-icon.png",
    });
  });
});
