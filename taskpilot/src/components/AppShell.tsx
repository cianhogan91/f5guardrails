"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, Briefcase, Building2, House, LogOut, Settings } from "lucide-react";
import { toast } from "sonner";
import { api, getMe, patchTask, type MiniUser, type Section } from "@/lib/api";
import { cn } from "@/lib/utils";

const NAV: { href: string; label: string; icon: typeof LayoutDashboard; section: Section | null }[] = [
  { href: "/", label: "Today", icon: LayoutDashboard, section: null },
  { href: "/sections/work", label: "Work", icon: Briefcase, section: "WORK" },
  { href: "/sections/business", label: "Business", icon: Building2, section: "BUSINESS" },
  { href: "/sections/personal", label: "Personal", icon: House, section: "PERSONAL" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<MiniUser | null>(null);
  const [dropSection, setDropSection] = useState<string | null>(null);

  useEffect(() => {
    getMe()
      .then((r) => setUser(r.user))
      .catch(() => router.push("/login"));
  }, [router]);

  // Drop a dragged task onto a section link to move it there (clears its package).
  async function handleDropSection(e: React.DragEvent, section: Section, label: string) {
    e.preventDefault();
    const id = e.dataTransfer.getData("text/taskId");
    setDropSection(null);
    if (!id) return;
    try {
      await patchTask(id, { section, packageId: null });
      toast.success(`Moved to ${label}`);
      window.dispatchEvent(new CustomEvent("tasks:changed"));
    } catch {
      toast.error("Could not move the task.");
    }
  }

  async function logout() {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.push("/login");
    router.refresh();
  }

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <div className="flex min-h-dvh">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-border bg-card p-4 md:flex">
        <div className="px-2 pb-6 pt-2">
          <div className="text-lg font-semibold tracking-tight">TaskPilot</div>
          <div className="text-xs text-muted-foreground">AI task planner</div>
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          {NAV.map((item) => {
            const Icon = item.icon;
            const dropActive = dropSection === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onDragOver={
                  item.section
                    ? (e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = "move";
                        setDropSection(item.href);
                      }
                    : undefined
                }
                onDragLeave={
                  item.section
                    ? (e) => {
                        if (!e.currentTarget.contains(e.relatedTarget as Node))
                          setDropSection((s) => (s === item.href ? null : s));
                      }
                    : undefined
                }
                onDrop={item.section ? (e) => handleDropSection(e, item.section as Section, item.label) : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  isActive(item.href) ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground",
                  dropActive && "bg-primary/10 text-primary ring-2 ring-inset ring-primary",
                )}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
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
        {NAV.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-medium",
                isActive(item.href) ? "text-primary" : "text-muted-foreground",
              )}
            >
              <Icon className="h-5 w-5" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
