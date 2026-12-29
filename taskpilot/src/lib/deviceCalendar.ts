"use client";

/**
 * Apple Calendar (device) sync via EventKit, exposed through the Capacitor
 * calendar plugin. Everything here is a no-op unless the app runs inside the
 * native iOS shell, so it's safe to import from the web build. Tasks with a due
 * date are pushed to the user's chosen device calendar; the task→event mapping
 * is kept per-device in localStorage.
 */
import { Capacitor } from "@capacitor/core";
import { CapacitorCalendar } from "@ebarooni/capacitor-calendar";
import type { Task } from "./api";

export function isNative(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

const LS_ENABLED = "tp_devcal_enabled";
const LS_CALID = "tp_devcal_calendarId";
const LS_MAP = "tp_devcal_map"; // { [taskId]: deviceEventId }

function readMap(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(LS_MAP) || "{}");
  } catch {
    return {};
  }
}
function writeMap(m: Record<string, string>): void {
  try {
    localStorage.setItem(LS_MAP, JSON.stringify(m));
  } catch {
    /* ignore */
  }
}

export function deviceCalEnabled(): boolean {
  try {
    return localStorage.getItem(LS_ENABLED) === "1";
  } catch {
    return false;
  }
}
export function setDeviceCalEnabled(on: boolean): void {
  try {
    localStorage.setItem(LS_ENABLED, on ? "1" : "0");
  } catch {
    /* ignore */
  }
}
export function getPreferredCalendarId(): string | null {
  try {
    return localStorage.getItem(LS_CALID);
  } catch {
    return null;
  }
}
export function setPreferredCalendarId(id: string): void {
  try {
    localStorage.setItem(LS_CALID, id);
  } catch {
    /* ignore */
  }
}

/** Ask iOS for full calendar access. Returns true if granted. */
export async function ensureCalendarAccess(): Promise<boolean> {
  if (!isNative()) return false;
  const { result } = await CapacitorCalendar.requestFullCalendarAccess();
  return result === "granted";
}

export type DeviceCalendar = { id: string; title: string };

/** Writable calendars on the device (where we can add events). */
export async function listWritableCalendars(): Promise<DeviceCalendar[]> {
  if (!isNative()) return [];
  const { calendars } = await CapacitorCalendar.listCalendars();
  return calendars
    .filter((c) => c.allowsContentModifications !== false)
    .map((c) => ({ id: c.id, title: c.title ?? "Calendar" }));
}

async function resolveCalendarId(): Promise<string | undefined> {
  const pref = getPreferredCalendarId();
  if (pref) return pref;
  try {
    const { calendar } = await CapacitorCalendar.getDefaultCalendar();
    return calendar?.id ?? undefined;
  } catch {
    return undefined;
  }
}

function eventTimes(task: Task): { start: number; end: number } | null {
  if (!task.dueDate) return null;
  const start = new Date(task.dueDate).getTime();
  const durMin = task.estimatedMinutes && task.estimatedMinutes > 0 ? task.estimatedMinutes : 30;
  return { start, end: start + durMin * 60000 };
}

/** Create/update/remove the device-calendar event for one task. */
export async function pushTaskToDevice(task: Task): Promise<void> {
  if (!isNative() || !deviceCalEnabled()) return;
  const map = readMap();
  const existingId = map[task.id];
  const times = eventTimes(task);

  if (!times) {
    if (existingId) {
      try {
        await CapacitorCalendar.deleteEvent({ id: existingId });
      } catch {
        /* already gone */
      }
      delete map[task.id];
      writeMap(map);
    }
    return;
  }

  const description = task.description || undefined;
  if (existingId) {
    try {
      await CapacitorCalendar.modifyEvent({
        id: existingId,
        title: task.title,
        startDate: times.start,
        endDate: times.end,
        ...(description ? { description } : {}),
      });
      return;
    } catch {
      // The event was likely deleted on the device — fall through and recreate.
      delete map[task.id];
    }
  }

  const calendarId = await resolveCalendarId();
  const { id } = await CapacitorCalendar.createEvent({
    title: task.title,
    startDate: times.start,
    endDate: times.end,
    ...(calendarId ? { calendarId } : {}),
    ...(description ? { description } : {}),
  });
  if (id) {
    map[task.id] = id;
    writeMap(map);
  }
}

export async function removeTaskFromDevice(taskId: string): Promise<void> {
  if (!isNative()) return;
  const map = readMap();
  const id = map[taskId];
  if (!id) return;
  try {
    await CapacitorCalendar.deleteEvent({ id });
  } catch {
    /* already gone */
  }
  delete map[taskId];
  writeMap(map);
}

/** Push every due-dated task to the device calendar. Returns how many synced. */
export async function syncTasksToDevice(tasks: Task[]): Promise<{ pushed: number }> {
  if (!isNative() || !deviceCalEnabled()) return { pushed: 0 };
  let pushed = 0;
  for (const t of tasks) {
    if (!t.dueDate) continue;
    try {
      await pushTaskToDevice(t);
      pushed++;
    } catch {
      /* skip this one */
    }
  }
  return { pushed };
}
