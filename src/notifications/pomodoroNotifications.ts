import Constants from "expo-constants";
import { isRunningInExpoGo } from "expo";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import {
  ensurePomodoroChannel as ensureChannel,
  installNotificationHandler,
  POMODORO_CHANNEL_ID,
  requestNativeNotificationPermission,
  schedulePhaseNotification,
  type NotificationNativeApi,
  type NotificationRuntime,
} from "@/notifications/notificationSetup";

export { POMODORO_CHANNEL_ID };

function readRuntime(): NotificationRuntime {
  let runningInExpoGo = false;
  try {
    runningInExpoGo = isRunningInExpoGo();
  } catch {
    runningInExpoGo = Constants.appOwnership === "expo";
  }
  return {
    platform: Platform.OS,
    appOwnership: Constants.appOwnership ?? null,
    executionEnvironment: Constants.executionEnvironment ?? null,
    runningInExpoGo,
  };
}

function nativeApi(): NotificationNativeApi {
  return {
    setNotificationHandler: (handler) => Notifications.setNotificationHandler(handler),
    setNotificationChannelAsync: (channelId, channel) =>
      Notifications.setNotificationChannelAsync(channelId, {
        name: channel.name,
        importance: channel.importance,
        enableVibrate: channel.enableVibrate,
        vibrationPattern: channel.vibrationPattern,
      }),
    getPermissionsAsync: () => Notifications.getPermissionsAsync(),
    requestPermissionsAsync: () => Notifications.requestPermissionsAsync(),
    scheduleNotificationAsync: (request) => Notifications.scheduleNotificationAsync(request),
  };
}

installNotificationHandler(readRuntime(), nativeApi());

export async function ensurePomodoroChannel(): Promise<void> {
  try {
    await ensureChannel(readRuntime(), nativeApi(), Notifications.AndroidImportance.HIGH);
  } catch {
    // Channel registration is best-effort on Android.
  }
}

export async function requestNotificationPermission(): Promise<boolean> {
  try {
    if (Platform.OS === "web") {
      if (typeof Notification === "undefined") return false;
      if (Notification.permission === "granted") return true;
      if (Notification.permission === "denied") return false;
      const result = await Notification.requestPermission();
      return result === "granted";
    }
    return await requestNativeNotificationPermission(
      readRuntime(),
      nativeApi(),
      Notifications.AndroidImportance.HIGH,
    );
  } catch {
    return false;
  }
}

export async function notifyPhaseComplete(phase: "focus" | "break"): Promise<void> {
  try {
    if (Platform.OS === "web") {
      const title = phase === "focus" ? "Focus session complete" : "Break complete";
      const body =
        phase === "focus" ? "Nice work. Time for a short break." : "Break is over. Ready for another focus block?";
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        new Notification(title, { body });
      }
      return;
    }
    await schedulePhaseNotification(readRuntime(), nativeApi(), phase, Notifications.AndroidImportance.HIGH);
  } catch {
    // In-app chime and timer UI remain the fallback when a notification cannot be shown.
  }
}
