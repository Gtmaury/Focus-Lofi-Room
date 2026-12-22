export const POMODORO_CHANNEL_ID = "pomodoro";

export type NotificationRuntime = {
  platform: string;
  appOwnership?: string | null;
  executionEnvironment?: string | null;
  runningInExpoGo?: boolean;
};

export type AndroidChannelPayload = {
  name: string;
  importance: number;
  enableVibrate: boolean;
  vibrationPattern: number[];
};

export type NotificationNativeApi = {
  setNotificationHandler?: (handler: {
    handleNotification: () => Promise<{
      shouldPlaySound: boolean;
      shouldSetBadge: boolean;
      shouldShowBanner: boolean;
      shouldShowList: boolean;
    }>;
  }) => void;
  setNotificationChannelAsync?: (channelId: string, channel: AndroidChannelPayload) => Promise<unknown>;
  getPermissionsAsync?: () => Promise<{ granted: boolean }>;
  requestPermissionsAsync?: () => Promise<{ granted: boolean }>;
  scheduleNotificationAsync?: (request: {
    content: { title: string; body: string; sound: string; channelId?: string };
    trigger: null;
  }) => Promise<unknown>;
};

const ANDROID_IMPORTANCE_HIGH = 6;

export function isExpoGoRuntime(runtime: NotificationRuntime): boolean {
  if (runtime.runningInExpoGo) return true;
  if (runtime.appOwnership === "expo") return true;
  // Expo Go is identified by appOwnership "expo". executionEnvironment
  // "storeClient" is also reported by development builds, which keep a working
  // notification module, so storeClient alone does not skip native setup.
  return runtime.executionEnvironment === "storeClient" && runtime.appOwnership === "expo";
}

export function shouldUseNativeNotifications(runtime: NotificationRuntime): boolean {
  if (runtime.platform === "web") return false;
  return !isExpoGoRuntime(runtime);
}

export function definedChannelPayload(input: Record<string, unknown>): AndroidChannelPayload {
  const payload: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value !== null && value !== undefined) payload[key] = value;
  }
  if (typeof payload.name !== "string" || typeof payload.importance !== "number") {
    throw new Error("Android notification channel requires a name and importance");
  }
  return payload as AndroidChannelPayload;
}

export function pomodoroChannelPayload(importance = ANDROID_IMPORTANCE_HIGH): AndroidChannelPayload {
  return definedChannelPayload({
    name: "Pomodoro",
    importance,
    enableVibrate: true,
    vibrationPattern: [0, 180, 80, 180],
  });
}

async function safely<T>(work: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await work();
  } catch {
    return fallback;
  }
}

export function installNotificationHandler(runtime: NotificationRuntime, api: NotificationNativeApi): void {
  if (!shouldUseNativeNotifications(runtime) || !api.setNotificationHandler) return;
  try {
    api.setNotificationHandler({
      handleNotification: async () => ({
        shouldPlaySound: false,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
  } catch {
    // Native handler registration must never block boot.
  }
}

export async function ensurePomodoroChannel(
  runtime: NotificationRuntime,
  api: NotificationNativeApi,
  importance = ANDROID_IMPORTANCE_HIGH,
): Promise<boolean> {
  if (runtime.platform !== "android" || !shouldUseNativeNotifications(runtime)) return false;
  if (!api.setNotificationChannelAsync) return false;
  const channel = pomodoroChannelPayload(importance);
  return safely(async () => {
    await api.setNotificationChannelAsync?.(POMODORO_CHANNEL_ID, channel);
    return true;
  }, false);
}

export async function requestNativeNotificationPermission(
  runtime: NotificationRuntime,
  api: NotificationNativeApi,
  importance = ANDROID_IMPORTANCE_HIGH,
): Promise<boolean> {
  if (!shouldUseNativeNotifications(runtime)) return false;
  return safely(async () => {
    await ensurePomodoroChannel(runtime, api, importance);
    const current = await api.getPermissionsAsync?.();
    if (current?.granted) return true;
    const requested = await api.requestPermissionsAsync?.();
    return Boolean(requested?.granted);
  }, false);
}

export async function schedulePhaseNotification(
  runtime: NotificationRuntime,
  api: NotificationNativeApi,
  phase: "focus" | "break",
  importance = ANDROID_IMPORTANCE_HIGH,
): Promise<boolean> {
  if (!shouldUseNativeNotifications(runtime) || !api.scheduleNotificationAsync) return false;
  const title = phase === "focus" ? "Focus session complete" : "Break complete";
  const body =
    phase === "focus" ? "Nice work. Time for a short break." : "Break is over. Ready for another focus block?";
  return safely(async () => {
    await ensurePomodoroChannel(runtime, api, importance);
    await api.scheduleNotificationAsync?.({
      content: {
        title,
        body,
        sound: "default",
        ...(runtime.platform === "android" ? { channelId: POMODORO_CHANNEL_ID } : {}),
      },
      trigger: null,
    });
    return true;
  }, false);
}
