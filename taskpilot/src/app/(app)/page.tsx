"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CalendarClock, Timer } from "lucide-react";
import { api, type Task } from "@/lib/api";
import { usePoll } from "@/lib/usePoll";
import { Card, CardContent } from "@/components/ui";
import { TaskCard } from "@/components/TaskCard";
import { ChatBox } from "@/components/ChatBox";
import { CreateTaskDialog } from "@/components/CreateTaskDialog";

type Today = {
  overdue: Task[];
  dueToday: Task[];
  activeTimers: Task[];
  stats: { total: number; done: number; open: number; coverage: number };
};

function StatTile({ label, value }: { label: string; value: string | number }) {
  return (
    <Card>
      <CardContent className="py-4">
        <div className="text-2xl font-semibold tracking-tight tabular-nums">{value}</div>
        <div className="mt-0.5 text-xs text-muted-foreground">{label}</div>
      </CardContent>
    </Card>
  );
}

function Section({ icon, title, tasks }: { icon: React.ReactNode; title: string; tasks: Task[] }) {
  if (tasks.length === 0) return null;
  return (
    <section className="space-y-2">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
        {icon} {title} <span className="tabular-nums">({tasks.length})</span>
      </h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {tasks.map((t) => (
          <TaskCard key={t.id} task={t} />
        ))}
      </div>
    </section>
  );
}

export default function DashboardPage() {
  const [data, setData] = useState<Today | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api<Today>("/api/today")
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load."));
  }, []);

  useEffect(() => load(), [load]);
  usePoll(load); // keep in sync with other household members' devices

  const nothing = data && data.overdue.length === 0 && data.dueToday.length === 0 && data.activeTimers.length === 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Today</h1>
          <p className="text-sm text-muted-foreground">Your plan at a glance</p>
        </div>
        <CreateTaskDialog onCreated={load} />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label="Open tasks" value={data ? data.stats.open : "—"} />
        <StatTile label="Completed" value={data ? data.stats.done : "—"} />
        <StatTile label="Completion" value={data ? `${data.stats.coverage}%` : "—"} />
        <StatTile label="Running timers" value={data ? data.activeTimers.length : "—"} />
      </div>

      <ChatBox onResult={load} />

      {error && <p className="text-sm text-destructive">{error}</p>}

      {nothing && (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Nothing due today and no timers running. Add a task or ask the assistant above.
          </CardContent>
        </Card>
      )}

      {data && (
        <div className="space-y-6">
          <Section icon={<AlertTriangle className="h-4 w-4 text-destructive" />} title="Overdue" tasks={data.overdue} />
          <Section icon={<CalendarClock className="h-4 w-4" />} title="Due today" tasks={data.dueToday} />
          <Section icon={<Timer className="h-4 w-4 text-primary" />} title="Timers running" tasks={data.activeTimers} />
        </div>
      )}
    </div>
  );
}
