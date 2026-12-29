"use client";

import Link from "next/link";
import { Clock, Timer, User } from "lucide-react";
import { Badge, Progress } from "@/components/ui";
import { type Task } from "@/lib/api";
import { sectionLabel, timeUntil } from "@/lib/utils";

function statusBadge(task: Task) {
  if (task.status === "DONE") return <Badge variant="success">Done</Badge>;
  if (task.status === "IN_PROGRESS") return <Badge>In progress</Badge>;
  return <Badge variant="muted">To do</Badge>;
}

export function TaskCard({ task }: { task: Task }) {
  const overdue = task.dueDate && new Date(task.dueDate) < new Date() && task.status !== "DONE";
  const timerActive = task.timerEndsAt && new Date(task.timerEndsAt) > new Date();

  return (
    <Link
      href={`/tasks/${task.id}`}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/taskId", task.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      className="block cursor-grab rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-accent active:cursor-grabbing"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate font-medium">{task.title}</div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <span>{sectionLabel(task.section)}</span>
            {task.package && <span>· {task.package.name}</span>}
            {task.assignee && (
              <span className="inline-flex items-center gap-1">
                · <User className="h-3 w-3" /> {task.assignee.name}
              </span>
            )}
          </div>
        </div>
        {statusBadge(task)}
      </div>

      <div className="mt-3">
        <Progress value={task.progress} />
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span className="tabular-nums">{task.progress}%</span>
        {task.dueDate && (
          <span className={overdue ? "inline-flex items-center gap-1 text-destructive" : "inline-flex items-center gap-1"}>
            <Clock className="h-3 w-3" /> {timeUntil(task.dueDate)}
          </span>
        )}
        {timerActive && (
          <span className="inline-flex items-center gap-1 text-primary">
            <Timer className="h-3 w-3" /> timer running
          </span>
        )}
      </div>
    </Link>
  );
}
