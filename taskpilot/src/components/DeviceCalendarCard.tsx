"use client";

import { useCallback, useEffect, useState } from "react";
import { Smartphone, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { api, type Task } from "@/lib/api";
import { Button, Card, CardContent, CardHeader, CardTitle, Badge, Select, Label } from "@/components/ui";
import {
  isNative,
  deviceCalEnabled,
  setDeviceCalEnabled,
  ensureCalendarAccess,
  listWritableCalendars,
  getPreferredCalendarId,
  setPreferredCalendarId,
  syncTasksToDevice,
  type DeviceCalendar,
} from "@/lib/deviceCalendar";

export function DeviceCalendarCard() {
  const [native, setNative] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [calendars, setCalendars] = useState<DeviceCalendar[]>([]);
  const [calId, setCalId] = useState<string>("");
  const [busy, setBusy] = useState(false);

  // Resolve native state only after mount (keeps SSR/CSR markup identical).
  useEffect(() => {
    if (!isNative()) return;
    setNative(true);
    setEnabled(deviceCalEnabled());
    setCalId(getPreferredCalendarId() ?? "");
    if (deviceCalEnabled()) {
      listWritableCalendars()
        .then(setCalendars)
        .catch(() => {});
    }
  }, []);

  const runSync = useCallback(async () => {
    const { tasks } = await api<{ tasks: Task[] }>("/api/tasks");
    return syncTasksToDevice(tasks);
  }, []);

  async function enable() {
    setBusy(true);
    try {
      const ok = await ensureCalendarAccess();
      if (!ok) {
        toast.error("Calendar access was denied. Enable it in iOS Settings → TaskPilot.");
        return;
      }
      setDeviceCalEnabled(true);
      setEnabled(true);
      const cals = await listWritableCalendars();
      setCalendars(cals);
      const first = getPreferredCalendarId() ?? cals[0]?.id ?? "";
      if (first) {
        setPreferredCalendarId(first);
        setCalId(first);
      }
      const { pushed } = await runSync();
      toast.success(`iPhone Calendar connected — ${pushed} task${pushed === 1 ? "" : "s"} synced.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not connect to Apple Calendar.");
    } finally {
      setBusy(false);
    }
  }

  function disable() {
    setDeviceCalEnabled(false);
    setEnabled(false);
    toast.success("iPhone Calendar sync turned off. Existing events stay in your calendar.");
  }

  function pickCalendar(id: string) {
    setCalId(id);
    setPreferredCalendarId(id);
  }

  async function syncNow() {
    setBusy(true);
    try {
      const { pushed } = await runSync();
      toast.success(`Synced — ${pushed} task${pushed === 1 ? "" : "s"} on your iPhone Calendar.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Sync failed.");
    } finally {
      setBusy(false);
    }
  }

  if (!native) return null;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2">
          <Smartphone className="h-5 w-5 text-primary" /> iPhone Calendar
        </CardTitle>
        <Badge variant={enabled ? "success" : "muted"}>{enabled ? "On" : "Off"}</Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Add tasks with a due date to your phone&apos;s Apple Calendar — including any Google,
          iCloud, or Exchange account you&apos;ve added to iOS. Uses the system calendar permission.
        </p>

        {!enabled ? (
          <Button onClick={enable} disabled={busy}>
            <Smartphone className="h-4 w-4" /> Connect iPhone Calendar
          </Button>
        ) : (
          <>
            {calendars.length > 0 && (
              <div>
                <Label htmlFor="devcal">Calendar</Label>
                <Select id="devcal" value={calId} onChange={(e) => pickCalendar(e.target.value)}>
                  {calendars.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </Select>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Button onClick={syncNow} disabled={busy}>
                <RefreshCw className={busy ? "h-4 w-4 animate-spin" : "h-4 w-4"} /> Sync now
              </Button>
              <Button variant="outline" onClick={disable} disabled={busy}>
                Turn off
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
