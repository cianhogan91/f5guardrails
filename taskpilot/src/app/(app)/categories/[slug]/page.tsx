"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { Sparkles, Pencil, Trash2 } from "lucide-react";
import {
  listCategories,
  listTasks,
  generateCategoryTasks,
  renameCategory,
  deleteCategory,
  type Category,
  type Task,
} from "@/lib/api";
import { usePoll } from "@/lib/usePoll";
import { Button, Card, CardContent } from "@/components/ui";
import { TaskCard } from "@/components/TaskCard";
import { CreateTaskDialog } from "@/components/CreateTaskDialog";

export default function CategoryPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);

  const category = useMemo(() => categories.find((c) => c.slug === slug) ?? null, [categories, slug]);

  const loadCats = useCallback(() => {
    listCategories().then((r) => setCategories(r.categories)).catch(() => {});
  }, []);
  useEffect(() => loadCats(), [loadCats]);

  const loadTasks = useCallback(() => {
    if (!category) return;
    listTasks(category.id)
      .then((r) => setTasks(r.tasks))
      .finally(() => setLoaded(true));
  }, [category]);
  useEffect(() => loadTasks(), [loadTasks]);
  usePoll(loadTasks); // reflect changes made by other household members

  useEffect(() => {
    const h = () => loadTasks();
    window.addEventListener("tasks:changed", h);
    return () => window.removeEventListener("tasks:changed", h);
  }, [loadTasks]);

  async function generate() {
    if (!category) return;
    setBusy(true);
    try {
      const { tasks: made, aiError } = await generateCategoryTasks(category.id);
      if (aiError) toast.warning(aiError);
      else toast.success(`Added ${made.length} task${made.length === 1 ? "" : "s"} to ${category.name}.`);
      loadTasks();
      window.dispatchEvent(new CustomEvent("tasks:changed"));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not generate tasks.");
    } finally {
      setBusy(false);
    }
  }

  async function rename() {
    if (!category) return;
    const name = window.prompt("Rename category", category.name);
    if (!name?.trim() || name.trim() === category.name) return;
    try {
      await renameCategory(category.id, name.trim());
      loadCats();
      window.dispatchEvent(new CustomEvent("categories:changed"));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not rename.");
    }
  }

  async function remove() {
    if (!category) return;
    if (!window.confirm(`Delete "${category.name}"? Its tasks move to another category.`)) return;
    try {
      await deleteCategory(category.id);
      toast.success("Category deleted.");
      window.dispatchEvent(new CustomEvent("categories:changed"));
      router.push("/");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not delete.");
    }
  }

  if (categories.length > 0 && !category) return <p className="text-sm text-destructive">Unknown category.</p>;
  if (!category) return <p className="text-sm text-muted-foreground">Loading…</p>;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-2xl font-semibold tracking-tight">{category.name}</h1>
            <button onClick={rename} aria-label="Rename category" className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground">
              <Pencil className="h-4 w-4" />
            </button>
            <button onClick={remove} aria-label="Delete category" className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-destructive">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
          <p className="text-sm text-muted-foreground">
            {tasks.length} task{tasks.length === 1 ? "" : "s"} · drag a card to the sidebar to move it
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button variant="outline" size="sm" onClick={generate} disabled={busy}>
            <Sparkles className="h-4 w-4" /> {busy ? "Generating…" : "Generate with AI"}
          </Button>
          <CreateTaskDialog defaultCategoryId={category.id} onCreated={loadTasks} />
        </div>
      </div>

      {loaded && tasks.length === 0 && (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No tasks in {category.name} yet. Add one, or tap <span className="font-medium">Generate with AI</span> for a starter set.
          </CardContent>
        </Card>
      )}

      {tasks.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {tasks.map((t) => (
            <TaskCard key={t.id} task={t} />
          ))}
        </div>
      )}
    </div>
  );
}
