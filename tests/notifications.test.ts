import { describe, expect, it, vi } from "vitest";

import {
  ensurePomodoroChannel,
  isExpoGoRuntime,
  pomodoroChannelPayload,
  requestNativeNotificationPermission,
  schedulePhaseNotification,
  shouldUseNativeNotifications,
  type NotificationNativeApi,
  type NotificationRuntime,
} from "../src/notifications/notificationSetup";

const expoGo: NotificationRuntime = {
  platform: "android",
  appOwnership: "expo",
  executionEnvironment: "storeClient",
  runningInExpoGo: true,
};

const nativeAndroid: NotificationRuntime = {
  platform: "android",
  appOwnership: null,
  executionEnvironment: "standalone",
  runningInExpoGo: false,
};

function assertNoNullish(value: unknown, path = "payload"): void {
  expect(value, path).not.toBeNull();
  expect(value, path).not.toBeUndefined();
  if (Array.isArray(value)) {
    value.forEach((item, index) => assertNoNullish(item, `${path}[${index}]`));
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, nested] of Object.entries(value)) {
      assertNoNullish(nested, `${path}.${key}`);
    }
  }
}

describe("notification setup helper", () => {
  it("skips Expo Go cleanly with zero rejections", async () => {
    const api: NotificationNativeApi = {
      setNotificationChannelAsync: vi.fn(async () => {
        throw new Error("Expo Go channel API should not be called");
      }),
      getPermissionsAsync: vi.fn(async () => {
        throw new Error("Expo Go permission API should not be called");
      }),
      requestPermissionsAsync: vi.fn(async () => {
        throw new Error("Expo Go permission API should not be called");
      }),
      scheduleNotificationAsync: vi.fn(async () => {
        throw new Error("Expo Go schedule API should not be called");
      }),
    };

    expect(isExpoGoRuntime(expoGo)).toBe(true);
    expect(shouldUseNativeNotifications(expoGo)).toBe(false);
    await expect(ensurePomodoroChannel(expoGo, api)).resolves.toBe(false);
    await expect(requestNativeNotificationPermission(expoGo, api)).resolves.toBe(false);
    await expect(schedulePhaseNotification(expoGo, api, "focus")).resolves.toBe(false);
    expect(api.setNotificationChannelAsync).not.toHaveBeenCalled();
    expect(api.getPermissionsAsync).not.toHaveBeenCalled();
    expect(api.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it("still registers channels on a native development build reported as storeClient", async () => {
    const developmentBuild: NotificationRuntime = {
      platform: "android",
      appOwnership: null,
      executionEnvironment: "storeClient",
      runningInExpoGo: false,
    };
    const setNotificationChannelAsync = vi.fn(async () => undefined);
    await expect(
      ensurePomodoroChannel(developmentBuild, { setNotificationChannelAsync }),
    ).resolves.toBe(true);
    expect(setNotificationChannelAsync).toHaveBeenCalledTimes(1);
  });

  it("registers a native Android channel with no null or undefined values", async () => {
    const setNotificationChannelAsync = vi.fn(async (_channelId: string, channel: Record<string, unknown>) => channel);
    const api: NotificationNativeApi = {
      setNotificationChannelAsync,
      getPermissionsAsync: vi.fn(async () => ({ granted: true })),
      requestPermissionsAsync: vi.fn(async () => ({ granted: true })),
      scheduleNotificationAsync: vi.fn(async () => "scheduled"),
    };

    const payload = pomodoroChannelPayload();
    assertNoNullish(payload);
    expect(Object.values(payload).every((value) => value !== null && value !== undefined)).toBe(true);

    await expect(ensurePomodoroChannel(nativeAndroid, api)).resolves.toBe(true);
    expect(setNotificationChannelAsync).toHaveBeenCalledTimes(1);
    const [, channel] = setNotificationChannelAsync.mock.calls[0];
    assertNoNullish(channel);
    expect(channel).toEqual({
      name: "Pomodoro",
      importance: 6,
      enableVibrate: true,
      vibrationPattern: [0, 180, 80, 180],
    });

    await expect(requestNativeNotificationPermission(nativeAndroid, api)).resolves.toBe(true);
    await expect(schedulePhaseNotification(nativeAndroid, api, "break")).resolves.toBe(true);
  });

  it("catches a rejecting setNotificationChannelAsync and never rejects outward", async () => {
    const api: NotificationNativeApi = {
      setNotificationChannelAsync: vi.fn(async () => {
        throw new Error("NullPointerException: getClass() on a null object reference");
      }),
      getPermissionsAsync: vi.fn(async () => ({ granted: false })),
      requestPermissionsAsync: vi.fn(async () => ({ granted: false })),
      scheduleNotificationAsync: vi.fn(async () => {
        throw new Error("schedule failed");
      }),
    };

    await expect(ensurePomodoroChannel(nativeAndroid, api)).resolves.toBe(false);
    await expect(requestNativeNotificationPermission(nativeAndroid, api)).resolves.toBe(false);
    await expect(schedulePhaseNotification(nativeAndroid, api, "focus")).resolves.toBe(false);
  });
});
