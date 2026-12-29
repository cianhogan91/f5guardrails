"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Plus, X } from "lucide-react";
import { Button, Input, Label, Select, Textarea } from "@/components/ui";
import { api, listPackages, listUsers, type MiniUser, type Pkg, type Section, type Task } from "@/lib/api";

export function CreateTaskDialog({
  defaultSection = "WORK",
  onCreated,
  label = "New task",
}: {
  defaultSection?: Section;
  onCreated: (task: Task) => void;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [section, setSection] = useState<Section>(defaultSection);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [due, setDue] = useState("");
  const [estimate, setEstimate] = useState("");
  const [packageId, setPackageId] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [withAI, setWithAI] = useState(true);
  const [packages, setPackages] = useState<Pkg[]>([]);
  const [users, setUsers] = useState<MiniUser[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => setSection(defaultSection), [defaultSection]);

  useEffect(() => {
    if (!open) return;
    listUsers().then((r) => setUsers(r.users)).catch(() => {});
  }, [open]);

  useEffect(() => {
    if (!open) return;
    listPackages(section).then((r) => setPackages(r.packages)).catch(() => {});
    setPackageId("");
  }, [open, section]);

  function reset() {
    setTitle("");
    setDescription("");
    setDue("");
    setEstimate("");
    setPackageId("");
    setAssigneeId("");
    setWithAI(true);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    try {
      const { task, aiError } = await api<{ task: Task; aiError: string | null }>("/api/tasks", {
        method: "POST",
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || undefined,
          section,
          packageId: packageId || null,
          assigneeId: assigneeId || null,
          dueDate: due ? new Date(due).toISOString() : null,
          estimatedMinutes: estimate ? Number(estimate) : null,
          generateMilestones: withAI,
        }),
      });
      if (aiError) toast.warning(aiError);
      else toast.success("Task created.");
      onCreated(task);
      reset();
      setOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create task.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" /> {label}
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-xl border border-border bg-card p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold">New task</h2>
              <button onClick={() => setOpen(false)} aria-label="Close" className="rounded-md p-1 hover:bg-accent">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={submit} className="space-y-4">
              <div>
                <Label htmlFor="t-title">Title</Label>
                <Input id="t-title" autoFocus required value={title} onChange={(e) => setTitle(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="t-desc">Details (optional)</Label>
                <Textarea id="t-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="t-section">Section</Label>
                  <Select id="t-section" value={section} onChange={(e) => setSection(e.target.value as Section)}>
                    <option value="WORK">Work</option>
                    <option value="BUSINESS">Business</option>
                    <option value="PERSONAL">Personal</option>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="t-pkg">Package</Label>
                  <Select id="t-pkg" value={packageId} onChange={(e) => setPackageId(e.target.value)}>
                    <option value="">None</option>
                    {packages.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="t-due">Due</Label>
                  <Input id="t-due" type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="t-est">Estimate (min)</Label>
                  <Input id="t-est" type="number" min={1} value={estimate} onChange={(e) => setEstimate(e.target.value)} />
                </div>
              </div>
              <div>
                <Label htmlFor="t-assignee">Assign to</Label>
                <Select id="t-assignee" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
                  <option value="">Me</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </Select>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={withAI} onChange={(e) => setWithAI(e.target.checked)} className="h-4 w-4" />
                Suggest step-by-step milestones with AI
              </label>
              <div className="flex justify-end gap-2 pt-1">
                <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={busy || !title.trim()}>
                  {busy ? "Creating…" : "Create task"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
