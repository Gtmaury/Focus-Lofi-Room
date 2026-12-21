import { Platform } from "react-native";
import * as Notifications from "expo-notifications";

export const POMODORO_CHANNEL_ID = "pomodoro";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function ensurePomodoroChannel(): Promise<void> {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(POMODORO_CHANNEL_ID, {
    name: "Pomodoro",
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 180, 80, 180],
    lightColor: "#F4D27A",
    sound: "default",
  });
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === "web") {
    if (typeof Notification === "undefined") return false;
    if (Notification.permission === "granted") return true;
    if (Notification.permission === "denied") return false;
    const result = await Notification.requestPermission();
    return result === "granted";
  }

  await ensurePomodoroChannel();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

export async function notifyPhaseComplete(phase: "focus" | "break"): Promise<void> {
  const title = phase === "focus" ? "Focus session complete" : "Break complete";
  const body =
    phase === "focus" ? "Nice work. Time for a short break." : "Break is over. Ready for another focus block?";

  if (Platform.OS === "web") {
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      new Notification(title, { body });
    }
    return;
  }

  await ensurePomodoroChannel();
  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: "default",
      ...(Platform.OS === "android" ? { channelId: POMODORO_CHANNEL_ID } : {}),
    },
    trigger: null,
  });
}
