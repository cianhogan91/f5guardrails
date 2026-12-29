"use client";

import { useEffect } from "react";
import { Toaster } from "sonner";
import { api, type Task } from "@/lib/api";
import { isNative, deviceCalEnabled, syncTasksToDevice } from "@/lib/deviceCalendar";

export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // Register the service worker so the app is installable (PWA) on phone + desktop.
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        /* registration is best-effort */
      });
    }
  }, []);

  // On the native iOS app, keep the device (Apple) Calendar in step with tasks.
  // Many task mutations dispatch `tasks:changed`; coalesce bursts and re-sync.
  useEffect(() => {
    if (!isNative()) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const onChange = () => {
      if (!deviceCalEnabled()) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        api<{ tasks: Task[] }>("/api/tasks")
          .then((r) => syncTasksToDevice(r.tasks))
          .catch(() => {});
      }, 1200);
    };
    window.addEventListener("tasks:changed", onChange);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener("tasks:changed", onChange);
    };
  }, []);

  return (
    <>
      {children}
      <Toaster position="top-center" richColors closeButton />
    </>
  );
}
