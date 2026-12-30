"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, Check, RotateCcw, Trash2 } from "lucide-react";
import { api, getTask, listUsers, patchTask, type MiniUser, type Priority, type Task } from "@/lib/api";
import { Badge, Button, Card, CardContent, Input, Label, Select, Textarea } from "@/components/ui";
import { MilestoneList } from "@/components/MilestoneList";
import { CountdownTimer } from "@/components/CountdownTimer";

function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

export default function TaskDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();
  const [task, setTask] = useState<Task | null>(null);
  const [users, setUsers] = useState<MiniUser[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  const load = useCallback(() => {
    getTask(id)
      .then(({ task }) => {
        setTask(task);
        setTitle(task.title);
        setDescription(task.description);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Not found."));
  }, [id]);

  useEffect(() => load(), [load]);
  useEffect(() => {
    listUsers().then((r) => setUsers(r.users)).catch(() => {});
  }, []);

  async function save(patch: Record<string, unknown>) {
    try {
      const { task: t } = await patchTask(id, patch);
      setTask(t);
      return t;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save.");
    }
  }

  async function saveText() {
    const t = await save({ title: title.trim(), description });
    if (t) toast.success("Saved.");
  }

  async function remove() {
    if (!window.confirm("Delete this task and its milestones? This cannot be undone.")) return;
    try {
      await api(`/api/tasks/${id}`, { method: "DELETE" });
      toast.success("Task deleted.");
      window.dispatchEvent(new CustomEvent("tasks:changed"));
      router.push(task?.category ? `/categories/${task.category.slug}` : "/");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete.");
    }
  }

  if (error) return <p className="text-sm text-destructive">{error}</p>;
  if (!task) return <p className="text-sm text-muted-foreground">Loading…</p>;

  const textDirty = title.trim() !== task.title || description !== task.description;

  return (
    <div className="space-y-6">
      <Link
        href={task.category ? `/categories/${task.category.slug}` : "/"}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> {task.category?.name ?? "Back"}
      </Link>

      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 space-y-2">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} className="text-lg font-semibold" />
          <Textarea rows={2} placeholder="Add details…" value={description} onChange={(e) => setDescription(e.target.value)} />
          {textDirty && (
            <Button size="sm" onClick={saveText}>
              Save changes
            </Button>
          )}
        </div>
        <Badge variant={task.status === "DONE" ? "success" : task.status === "IN_PROGRESS" ? "default" : "muted"}>
          {task.status === "DONE" ? "Done" : task.status === "IN_PROGRESS" ? "In progress" : "To do"}
        </Badge>
      </div>

      <div className="flex flex-wrap gap-2">
        {task.status === "DONE" ? (
          <Button variant="outline" size="sm" onClick={() => save({ status: "TODO", progress: 0 })}>
            <RotateCcw className="h-4 w-4" /> Reopen
          </Button>
        ) : (
          <Button size="sm" onClick={() => save({ status: "DONE", progress: 100 })}>
            <Check className="h-4 w-4" /> Mark done
          </Button>
        )}
        <Button variant="destructive" size="sm" onClick={remove}>
          <Trash2 className="h-4 w-4" /> Delete
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-5">
        <div className="space-y-6 md:col-span-3">
          <Card>
            <CardContent>
              <MilestoneList task={task} onChange={setTask} />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4 md:col-span-2">
          <CountdownTimer task={task} onChange={setTask} />

          <Card>
            <CardContent className="space-y-3">
              <div>
                <Label htmlFor="d-due">Due date</Label>
                <Input
                  id="d-due"
                  type="datetime-local"
                  value={toLocalInput(task.dueDate)}
                  onChange={(e) => save({ dueDate: e.target.value ? new Date(e.target.value).toISOString() : null })}
                />
              </div>
              <div>
                <Label htmlFor="d-pri">Priority</Label>
                <Select id="d-pri" value={task.priority} onChange={(e) => save({ priority: e.target.value as Priority })}>
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="d-assignee">Assigned to</Label>
                <Select
                  id="d-assignee"
                  value={task.assigneeId ?? ""}
                  onChange={(e) => save({ assigneeId: e.target.value || null })}
                >
                  <option value="">Owner ({task.owner.name})</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="d-est">Estimate (min)</Label>
                <Input
                  id="d-est"
                  type="number"
                  min={1}
                  defaultValue={task.estimatedMinutes ?? ""}
                  onBlur={(e) => save({ estimatedMinutes: e.target.value ? Number(e.target.value) : null })}
                />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
