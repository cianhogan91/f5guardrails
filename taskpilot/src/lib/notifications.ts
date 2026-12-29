// Client-side browser notifications. Works while the app is open or installed.
// (On iOS, delivery when fully closed requires an installed PWA + web push — a
// documented future step; see README.)

export async function ensureNotificationPermission(): Promise<boolean> {
  if (typeof window === "undefined" || !("Notification" in window)) return false;
  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;
  try {
    const result = await Notification.requestPermission();
    return result === "granted";
  } catch {
    return false;
  }
}

export function notify(title: string, body?: string): void {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;
  try {
    new Notification(title, { body, icon: "/icon.svg", badge: "/icon.svg" });
  } catch {
    // Some browsers require notifications be shown via the service worker; ignore failures.
  }
}
