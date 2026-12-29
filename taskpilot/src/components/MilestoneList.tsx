"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Check, Circle, Plus, Sparkles, Trash2 } from "lucide-react";
import { Button, Input, Progress } from "@/components/ui";
import { api, type Task } from "@/lib/api";
import { minutesLabel } from "@/lib/utils";

export function MilestoneList({ task, onChange }: { task: Task; onChange: (t: Task) => void }) {
  const [newTitle, setNewTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [generating, setGenerating] = useState(false);

  async function refresh() {
    const { task: t } = await api<{ task: Task }>(`/api/tasks/${task.id}`);
    onChange(t);
  }

  async function toggle(id: string, done: boolean) {
    try {
      await api(`/api/milestones/${id}`, { method: "PATCH", body: JSON.stringify({ done }) });
      await refresh();
    } catch {
      toast.error("Could not update the stage.");
    }
  }

  async function addMilestone() {
    if (!newTitle.trim()) return;
    setBusy(true);
    try {
      await api(`/api/tasks/${task.id}/milestones`, { method: "POST", body: JSON.stringify({ title: newTitle.trim() }) });
      setNewTitle("");
      await refresh();
    } catch {
      toast.error("Could not add the stage.");
    } finally {
      setBusy(false);
    }
  }

  async function removeMilestone(id: string) {
    try {
      await api(`/api/milestones/${id}`, { method: "DELETE" });
      await refresh();
    } catch {
      toast.error("Could not remove the stage.");
    }
  }

  async function generate() {
    setGenerating(true);
    try {
      const { task: t } = await api<{ task: Task }>(`/api/tasks/${task.id}/milestones/generate`, { method: "POST" });
      onChange(t);
      toast.success("AI suggested a step-by-step plan.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not generate milestones.");
    } finally {
      setGenerating(false);
    }
  }

  async function setManualProgress(pct: number) {
    try {
      const { task: t } = await api<{ task: Task }>(`/api/tasks/${task.id}`, {
        method: "PATCH",
        body: JSON.stringify({ progress: pct }),
      });
      onChange(t);
    } catch {
      toast.error("Could not update progress.");
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <div className="mb-1.5 flex items-center justify-between text-sm">
          <span className="font-medium">Progress</span>
          <span className="tabular-nums text-muted-foreground">{task.progress}%</span>
        </div>
        <Progress value={task.progress} />
      </div>

      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Milestones</h3>
        <Button variant="outline" size="sm" onClick={generate} disabled={generating}>
          <Sparkles className="h-4 w-4" /> {generating ? "Thinking…" : task.milestones.length ? "Re-plan with AI" : "Suggest with AI"}
        </Button>
      </div>

      {task.milestones.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
          No milestones yet. Add stages below, let AI suggest a plan, or set progress manually:
          <div className="mt-3 flex flex-wrap gap-2">
            {[0, 25, 50, 75, 100].map((p) => (
              <Button key={p} variant="outline" size="sm" onClick={() => setManualProgress(p)}>
                {p}%
              </Button>
            ))}
          </div>
        </div>
      ) : (
        <ul className="space-y-2">
          {task.milestones.map((m, i) => (
            <li key={m.id} className="flex items-start gap-3 rounded-lg border border-border p-3">
              <button
                onClick={() => toggle(m.id, !m.done)}
                aria-label={m.done ? "Mark incomplete" : "Mark complete"}
                className={m.done ? "mt-0.5 text-primary" : "mt-0.5 text-muted-foreground hover:text-foreground"}
              >
                {m.done ? <Check className="h-5 w-5" /> : <Circle className="h-5 w-5" />}
              </button>
              <div className="min-w-0 flex-1">
                <div className={m.done ? "text-sm font-medium line-through opacity-60" : "text-sm font-medium"}>
                  <span className="mr-1 text-muted-foreground">{i + 1}.</span>
                  {m.title}
                </div>
                {m.detail && <p className="mt-0.5 text-xs text-muted-foreground">{m.detail}</p>}
                {m.estimatedMinutes ? (
                  <p className="mt-0.5 text-xs text-muted-foreground">Est. {minutesLabel(m.estimatedMinutes)}</p>
                ) : null}
              </div>
              <button onClick={() => removeMilestone(m.id)} aria-label="Delete stage" className="text-muted-foreground hover:text-destructive">
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex gap-2">
        <Input
          placeholder="Add a stage…"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && addMilestone()}
        />
        <Button size="sm" onClick={addMilestone} disabled={busy || !newTitle.trim()}>
          <Plus className="h-4 w-4" /> Add
        </Button>
      </div>
    </div>
  );
}
