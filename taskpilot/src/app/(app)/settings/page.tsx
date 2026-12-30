"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CalendarDays, RefreshCw, Link2, Unlink } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Button, Card, CardContent, CardHeader, CardTitle, Badge } from "@/components/ui";
import { DeviceCalendarCard } from "@/components/DeviceCalendarCard";
import { HouseholdCard } from "@/components/HouseholdCard";

type GoogleStatus = { enabled: boolean; connected: boolean; email: string | null };
type SyncResult = { pushed: number; updated: number; created: number; unlinked: number };

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="text-sm text-muted-foreground">Loading…</div>}>
      <SettingsInner />
    </Suspense>
  );
}

function SettingsInner() {
  const params = useSearchParams();
  const [status, setStatus] = useState<GoogleStatus | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<GoogleStatus>("/api/google/status")
      .then(setStatus)
      .catch(() => setStatus({ enabled: false, connected: false, email: null }));
  }, []);

  useEffect(() => load(), [load]);

  // Surface the result of the OAuth redirect.
  useEffect(() => {
    const g = params.get("google");
    if (!g) return;
    const msg: Record<string, [boolean, string]> = {
      connected: [true, "Google Calendar connected."],
      denied: [false, "Connection cancelled."],
      disabled: [false, "Google Calendar isn't configured on the server."],
      badstate: [false, "Connection expired — please try again."],
      error: [false, "Could not connect to Google."],
    };
    const entry = msg[g];
    if (entry) (entry[0] ? toast.success : toast.error)(entry[1]);
    window.history.replaceState({}, "", "/settings");
  }, [params]);

  async function sync() {
    setBusy(true);
    try {
      const r = await api<SyncResult>("/api/google/sync", { method: "POST" });
      toast.success(
        `Synced — ${r.pushed} pushed, ${r.created} imported, ${r.updated} updated.`,
      );
      window.dispatchEvent(new CustomEvent("tasks:changed"));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Sync failed.");
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    if (!confirm("Disconnect Google Calendar? Existing events stay in your calendar.")) return;
    setBusy(true);
    try {
      await api("/api/google/disconnect", { method: "POST" });
      toast.success("Disconnected.");
      load();
    } catch {
      toast.error("Could not disconnect.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">Household, connections and integrations</p>
      </div>

      <HouseholdCard />

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <CardTitle className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-primary" /> Google Calendar
          </CardTitle>
          {status?.connected ? (
            <Badge variant="success">Connected</Badge>
          ) : status?.enabled ? (
            <Badge variant="muted">Not connected</Badge>
          ) : (
            <Badge variant="warning">Not configured</Badge>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Two-way sync: tasks with a due date appear as calendar events, and changes you make in
            Google Calendar flow back into TaskPilot.
          </p>

          {!status && <p className="text-sm text-muted-foreground">Loading…</p>}

          {status && !status.enabled && (
            <div className="space-y-2 text-sm">
              <p className="text-amber-600 dark:text-amber-400">
                OAuth sync is built in — it switches on once the server has a Google OAuth client.
                To enable it:
              </p>
              <ol className="list-decimal space-y-1 pl-5 text-muted-foreground">
                <li>
                  In{" "}
                  <a
                    className="underline"
                    href="https://console.cloud.google.com/apis/credentials"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Google Cloud Console
                  </a>
                  , enable the Google Calendar API and create an OAuth client (type: Web application).
                </li>
                <li>
                  Set its redirect URI to <code>{"<your-app-url>"}/api/google/callback</code>.
                </li>
                <li>
                  Add <code>GOOGLE_CLIENT_ID</code>, <code>GOOGLE_CLIENT_SECRET</code>, and{" "}
                  <code>GOOGLE_REDIRECT_URI</code> to your environment (see README), then restart.
                </li>
              </ol>
              <p className="text-muted-foreground">
                The <span className="font-medium">Connect Google Calendar</span> button appears here
                automatically once they&apos;re set.
              </p>
            </div>
          )}

          {status?.enabled && status.connected && (
            <>
              {status.email && (
                <p className="text-sm">
                  Connected as <span className="font-medium">{status.email}</span>
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button onClick={sync} disabled={busy}>
                  <RefreshCw className={busy ? "h-4 w-4 animate-spin" : "h-4 w-4"} /> Sync now
                </Button>
                <Button variant="outline" onClick={disconnect} disabled={busy}>
                  <Unlink className="h-4 w-4" /> Disconnect
                </Button>
              </div>
            </>
          )}

          {status?.enabled && !status.connected && (
            <Button onClick={() => (window.location.href = "/api/google/connect")}>
              <Link2 className="h-4 w-4" /> Connect Google Calendar
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Native-only: shows inside the iOS app, hidden on the web. */}
      <DeviceCalendarCard />
    </div>
  );
}
