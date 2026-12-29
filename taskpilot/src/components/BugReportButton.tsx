"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Bug, X } from "lucide-react";
import { toast } from "sonner";
import { Button, Textarea } from "@/components/ui";
import { api } from "@/lib/api";

/** Fixed "Report a bug" control shown on every page. Posts to /api/bugs, which notifies the developer. */
export function BugReportButton() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [description, setDescription] = useState("");
  const [sending, setSending] = useState(false);

  async function submit() {
    if (!description.trim()) return;
    setSending(true);
    try {
      await api("/api/bugs", {
        method: "POST",
        body: JSON.stringify({
          page: pathname,
          description: description.trim(),
          userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "",
        }),
      });
      toast.success("Thanks — the developer has been notified.");
      setDescription("");
      setOpen(false);
    } catch {
      toast.error("Could not send the report. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label="Report a bug"
        className="fixed bottom-4 right-4 z-40 flex h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium shadow-lg transition-colors hover:bg-accent"
      >
        <Bug className="h-4 w-4" />
        <span className="hidden sm:inline">Report a bug</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <div className="w-full max-w-md rounded-xl border border-border bg-card p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold">Report a bug</h2>
              <button onClick={() => setOpen(false)} aria-label="Close" className="rounded-md p-1 hover:bg-accent">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-2 text-xs text-muted-foreground">
              On <span className="font-mono">{pathname}</span>. Tell us what went wrong.
            </p>
            <Textarea
              rows={4}
              autoFocus
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What happened? What did you expect?"
            />
            <div className="mt-3 flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button size="sm" onClick={submit} disabled={sending || !description.trim()}>
                {sending ? "Sending…" : "Send report"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
