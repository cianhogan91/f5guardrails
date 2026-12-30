"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, Briefcase, Building2, Shapes, Plus, LogOut, Settings } from "lucide-react";
import { toast } from "sonner";
import { api, getMe, patchTask, listCategories, createCategory, type Category, type MiniUser } from "@/lib/api";
import { cn } from "@/lib/utils";

const TASK_DND_KEY = "text/taskId";

function iconFor(slug: string): typeof LayoutDashboard {
  if (slug === "work") return Briefcase;
  if (slug === "business") return Building2;
  return Shapes;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<MiniUser | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [dropTarget, setDropTarget] = useState<string | null>(null);

  const loadCategories = useCallback(() => {
    listCategories()
      .then((r) => setCategories(r.categories))
      .catch(() => {});
  }, []);

  useEffect(() => {
    getMe()
      .then((r) => setUser(r.user))
      .catch(() => router.push("/login"));
  }, [router]);

  useEffect(() => {
    loadCategories();
    const h = () => loadCategories();
    window.addEventListener("categories:changed", h);
    return () => window.removeEventListener("categories:changed", h);
  }, [loadCategories]);

  // Drop a dragged task onto a category to move it there.
  async function handleDropCategory(e: React.DragEvent, categoryId: string, label: string) {
    e.preventDefault();
    const id = e.dataTransfer.getData(TASK_DND_KEY);
    setDropTarget(null);
    if (!id) return;
    try {
      await patchTask(id, { categoryId });
      toast.success(`Moved to ${label}`);
      window.dispatchEvent(new CustomEvent("tasks:changed"));
    } catch {
      toast.error("Could not move the task.");
    }
  }

  async function newCategory() {
    const name = window.prompt("New category (e.g. Housework, Fitness, Personal)");
    if (!name?.trim()) return;
    try {
      const { category } = await createCategory(name.trim());
      toast.success(`Created ${category.name}`);
      loadCategories();
      window.dispatchEvent(new CustomEvent("categories:changed"));
      router.push(`/categories/${category.slug}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not create category.");
    }
  }

  async function logout() {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.push("/login");
    router.refresh();
  }

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  const dndProps = (categoryId: string, slug: string, label: string) => ({
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      setDropTarget(slug);
    },
    onDragLeave: (e: React.DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node)) setDropTarget((s) => (s === slug ? null : s));
    },
    onDrop: (e: React.DragEvent) => handleDropCategory(e, categoryId, label),
  });

  const mobileNav = categories.slice(0, 3);

  return (
    <div className="flex min-h-dvh">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-border bg-card p-4 md:flex">
        <div className="px-2 pb-6 pt-2">
          <div className="text-lg font-semibold tracking-tight">TaskPilot</div>
          <div className="text-xs text-muted-foreground">AI task planner</div>
        </div>
        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto">
          <Link
            href="/"
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              isActive("/") ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            <LayoutDashboard className="h-4 w-4" /> Today
          </Link>

          {categories.map((c) => {
            const Icon = iconFor(c.slug);
            const href = `/categories/${c.slug}`;
            const dropActive = dropTarget === c.slug;
            return (
              <Link
                key={c.id}
                href={href}
                {...dndProps(c.id, c.slug, c.name)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  isActive(href) ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground",
                  dropActive && "bg-primary/10 text-primary ring-2 ring-inset ring-primary",
                )}
              >
                <Icon className="h-4 w-4" />
                <span className="truncate">{c.name}</span>
              </Link>
            );
          })}

          <button
            onClick={newCategory}
            className="mt-1 flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <Plus className="h-4 w-4" /> New category
          </button>
        </nav>

        <div className="mt-auto border-t border-border pt-3">
          <Link
            href="/settings"
            className={cn(
              "mb-2 flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              isActive("/settings") ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            <Settings className="h-4 w-4" /> Settings
          </Link>
          <div className="truncate px-3 text-sm font-medium">{user?.name ?? "…"}</div>
          <div className="truncate px-3 text-xs text-muted-foreground">{user?.email}</div>
          <button
            onClick={logout}
            className="mt-2 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-card/80 px-4 py-3 backdrop-blur md:hidden">
          <span className="text-base font-semibold">TaskPilot</span>
          <div className="flex items-center gap-1">
            <Link href="/settings" aria-label="Settings" className="rounded-md p-1.5 hover:bg-accent">
              <Settings className="h-4 w-4" />
            </Link>
            <button onClick={logout} aria-label="Sign out" className="rounded-md p-1.5 hover:bg-accent">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6">{children}</main>
      </div>

      {/* Mobile bottom nav */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-30 flex border-t border-border bg-card/95 backdrop-blur md:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <Link
          href="/"
          className={cn(
            "flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-medium",
            isActive("/") ? "text-primary" : "text-muted-foreground",
          )}
        >
          <LayoutDashboard className="h-5 w-5" />
          Today
        </Link>
        {mobileNav.map((c) => {
          const Icon = iconFor(c.slug);
          const href = `/categories/${c.slug}`;
          return (
            <Link
              key={c.id}
              href={href}
              className={cn(
                "flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-medium",
                isActive(href) ? "text-primary" : "text-muted-foreground",
              )}
            >
              <Icon className="h-5 w-5" />
              <span className="max-w-full truncate px-1">{c.name}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
