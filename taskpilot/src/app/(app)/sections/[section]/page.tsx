"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { FolderPlus } from "lucide-react";
import { api, listPackages, listTasks, patchTask, type Pkg, type Task } from "@/lib/api";
import { sectionFromSlug, sectionLabel, cn } from "@/lib/utils";
import { Button, Card, CardContent } from "@/components/ui";
import { TaskCard } from "@/components/TaskCard";
import { CreateTaskDialog } from "@/components/CreateTaskDialog";

// Shared drag payload key so cards, package zones and the sidebar all speak the same language.
export const TASK_DND_KEY = "text/taskId";

export default function SectionPage() {
  const params = useParams<{ section: string }>();
  const section = sectionFromSlug(params.section ?? "");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [packages, setPackages] = useState<Pkg[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [dropZone, setDropZone] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!section) return;
    Promise.all([listTasks(section), listPackages(section)])
      .then(([t, p]) => {
        setTasks(t.tasks);
        setPackages(p.packages);
      })
      .finally(() => setLoaded(true));
  }, [section]);

  useEffect(() => load(), [load]);

  // Reload when a task is moved from elsewhere (e.g. dropped onto a sidebar section).
  useEffect(() => {
    const handler = () => load();
    window.addEventListener("tasks:changed", handler);
    return () => window.removeEventListener("tasks:changed", handler);
  }, [load]);

  async function addPackage() {
    if (!section) return;
    const name = window.prompt(`New ${sectionLabel(section)} package (e.g. House, Errands)`);
    if (!name?.trim()) return;
    await api("/api/packages", { method: "POST", body: JSON.stringify({ name: name.trim(), section }) }).catch(() => {});
    load();
  }

  // Move a task into a package (packageId) or out of any package (null).
  async function moveToPackage(taskId: string, packageId: string | null, zoneLabel: string) {
    const task = tasks.find((t) => t.id === taskId);
    if (task && (task.packageId ?? null) === packageId) return; // no-op
    try {
      await patchTask(taskId, { packageId });
      toast.success(`Moved to ${zoneLabel}`);
      load();
      window.dispatchEvent(new CustomEvent("tasks:changed"));
    } catch {
      toast.error("Could not move the task.");
    }
  }

  function zoneProps(zoneId: string, packageId: string | null, zoneLabel: string) {
    return {
      onDragOver: (e: React.DragEvent) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
      },
      onDragEnter: () => setDropZone(zoneId),
      onDragLeave: (e: React.DragEvent) => {
        // only clear if leaving the zone itself, not entering a child
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDropZone((z) => (z === zoneId ? null : z));
      },
      onDrop: (e: React.DragEvent) => {
        e.preventDefault();
        const id = e.dataTransfer.getData(TASK_DND_KEY);
        setDropZone(null);
        if (id) moveToPackage(id, packageId, zoneLabel);
      },
    };
  }

  if (!section) return <p className="text-sm text-destructive">Unknown section.</p>;

  const grouped = packages.map((p) => ({ pkg: p, tasks: tasks.filter((t) => t.packageId === p.id) }));
  const ungrouped = tasks.filter((t) => !t.packageId);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{sectionLabel(section)}</h1>
          <p className="text-sm text-muted-foreground">
            {tasks.length} task{tasks.length === 1 ? "" : "s"} · drag a card to re-file it
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={addPackage}>
            <FolderPlus className="h-4 w-4" /> Package
          </Button>
          <CreateTaskDialog defaultSection={section} onCreated={load} />
        </div>
      </div>

      {loaded && tasks.length === 0 && packages.length === 0 && (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No {sectionLabel(section).toLowerCase()} tasks yet. Create one, or group them into a package.
          </CardContent>
        </Card>
      )}

      {grouped.map(({ pkg, tasks: list }) => (
        <section
          key={pkg.id}
          {...zoneProps(`pkg-${pkg.id}`, pkg.id, pkg.name)}
          className={cn(
            "space-y-2 rounded-xl border border-transparent p-2 transition-colors",
            dropZone === `pkg-${pkg.id}` && "border-primary/50 bg-primary/5",
          )}
        >
          <h2 className="px-1 text-sm font-semibold">{pkg.name}</h2>
          {list.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border px-3 py-4 text-sm text-muted-foreground">
              Drop a task here to add it to {pkg.name}.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {list.map((t) => (
                <TaskCard key={t.id} task={t} />
              ))}
            </div>
          )}
        </section>
      ))}

      {(packages.length > 0 || ungrouped.length > 0) && (
        <section
          {...zoneProps("ungrouped", null, "no package")}
          className={cn(
            "space-y-2 rounded-xl border border-transparent p-2 transition-colors",
            dropZone === "ungrouped" && "border-primary/50 bg-primary/5",
          )}
        >
          {packages.length > 0 && <h2 className="px-1 text-sm font-semibold">Other tasks</h2>}
          {ungrouped.length === 0 ? (
            packages.length > 0 && (
              <p className="rounded-lg border border-dashed border-border px-3 py-4 text-sm text-muted-foreground">
                Drop a task here to remove it from its package.
              </p>
            )
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {ungrouped.map((t) => (
                <TaskCard key={t.id} task={t} />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
