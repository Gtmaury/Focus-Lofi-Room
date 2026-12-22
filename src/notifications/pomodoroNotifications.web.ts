export const POMODORO_CHANNEL_ID = "pomodoro";

export async function ensurePomodoroChannel(): Promise<void> {
  // Web uses the Notification API instead of Android channels.
}

export async function requestNotificationPermission(): Promise<boolean> {
  try {
    if (typeof Notification === "undefined") return false;
    if (Notification.permission === "granted") return true;
    if (Notification.permission === "denied") return false;
    const result = await Notification.requestPermission();
    return result === "granted";
  } catch {
    return false;
  }
}

export async function notifyPhaseComplete(phase: "focus" | "break"): Promise<void> {
  try {
    const title = phase === "focus" ? "Focus session complete" : "Break complete";
    const body =
      phase === "focus" ? "Nice work. Time for a short break." : "Break is over. Ready for another focus block?";
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      new Notification(title, { body });
    }
  } catch {
    // Browser notification failures stay silent; the in-app chime still plays.
  }
}
