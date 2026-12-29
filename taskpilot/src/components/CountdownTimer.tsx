"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Play, Square, TimerReset } from "lucide-react";
import { Button, Input } from "@/components/ui";
import { api, type Task } from "@/lib/api";
import { formatCountdown } from "@/lib/utils";
import { ensureNotificationPermission, notify } from "@/lib/notifications";

function secsLeft(endsAt: string | null): number {
  if (!endsAt) return 0;
  return Math.max(0, Math.round((new Date(endsAt).getTime() - Date.now()) / 1000));
}

export function CountdownTimer({ task, onChange }: { task: Task; onChange: (t: Task) => void }) {
  const [remaining, setRemaining] = useState(() => secsLeft(task.timerEndsAt));
  const [minutes, setMinutes] = useState(task.estimatedMinutes && task.estimatedMinutes > 0 ? task.estimatedMinutes : 25);
  const [busy, setBusy] = useState(false);
  const fired = useRef(false);

  useEffect(() => {
    setRemaining(secsLeft(task.timerEndsAt));
    fired.current = false;
  }, [task.timerEndsAt]);

  useEffect(() => {
    if (!task.timerEndsAt) return;
    const id = setInterval(() => {
      const left = secsLeft(task.timerEndsAt);
      setRemaining(left);
      if (left <= 0 && !fired.current) {
        fired.current = true;
        notify(`Time's up: ${task.title}`, "Your countdown finished.");
        toast.info(`Time's up for "${task.title}"`);
        clearInterval(id);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [task.timerEndsAt, task.title]);

  async function start() {
    setBusy(true);
    await ensureNotificationPermission();
    try {
      const { task: t } = await api<{ task: Task }>(`/api/tasks/${task.id}/timer`, {
        method: "POST",
        body: JSON.stringify({ durationSec: Math.round(minutes * 60) }),
      });
      onChange(t);
    } catch {
      toast.error("Could not start the timer.");
    } finally {
      setBusy(false);
    }
  }

  async function stop() {
    setBusy(true);
    try {
      const { task: t } = await api<{ task: Task }>(`/api/tasks/${task.id}/timer`, { method: "DELETE" });
      onChange(t);
    } catch {
      toast.error("Could not stop the timer.");
    } finally {
      setBusy(false);
    }
  }

  const active = !!task.timerEndsAt && remaining > 0;
  const finished = !!task.timerEndsAt && remaining <= 0;

  return (
    <div className="rounded-xl border border-border p-4">
      <div className="mb-2 text-sm font-medium">Countdown timer</div>
      {active && (
        <div className="flex items-center justify-between gap-3">
          <span className="font-mono text-3xl tabular-nums">{formatCountdown(remaining)}</span>
          <Button variant="outline" size="sm" onClick={stop} disabled={busy}>
            <Square className="h-4 w-4" /> Stop
          </Button>
        </div>
      )}
      {finished && (
        <div className="flex items-center justify-between gap-3">
          <span className="text-lg font-semibold text-primary">Time&apos;s up!</span>
          <Button variant="outline" size="sm" onClick={stop} disabled={busy}>
            <TimerReset className="h-4 w-4" /> Reset
          </Button>
        </div>
      )}
      {!task.timerEndsAt && (
        <div className="flex items-center gap-2">
          <Input
            type="number"
            min={1}
            max={1440}
            value={minutes}
            onChange={(e) => setMinutes(Math.max(1, Number(e.target.value) || 1))}
            className="w-24"
            aria-label="Minutes"
          />
          <span className="text-sm text-muted-foreground">min</span>
          <Button size="sm" onClick={start} disabled={busy} className="ml-auto">
            <Play className="h-4 w-4" /> Start
          </Button>
        </div>
      )}
    </div>
  );
}
