"use client";

import { useCallback, useEffect, useState } from "react";
import { Home, Users, Copy, LogOut, Pencil } from "lucide-react";
import { toast } from "sonner";
import {
  getWorkspace,
  joinWorkspace,
  leaveWorkspace,
  renameWorkspace,
  type Workspace,
} from "@/lib/api";
import { Button, Card, CardContent, CardHeader, CardTitle, Input } from "@/components/ui";

export function HouseholdCard() {
  const [ws, setWs] = useState<Workspace | null>(null);
  const [meId, setMeId] = useState<string>("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    getWorkspace()
      .then((r) => {
        setWs(r.workspace);
        setMeId(r.meId);
      })
      .catch(() => {});
  }, []);
  useEffect(() => load(), [load]);

  async function copyCode() {
    if (!ws) return;
    try {
      await navigator.clipboard.writeText(ws.joinCode);
      toast.success("Share code copied.");
    } catch {
      toast.message(`Share code: ${ws.joinCode}`);
    }
  }

  async function join() {
    if (!code.trim()) return;
    setBusy(true);
    try {
      const r = await joinWorkspace(code.trim());
      toast.success(`Joined ${r.workspace.name}.`);
      setCode("");
      load();
      // Everything on screen is workspace-scoped — refresh nav + views.
      window.dispatchEvent(new CustomEvent("categories:changed"));
      window.dispatchEvent(new CustomEvent("tasks:changed"));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not join.");
    } finally {
      setBusy(false);
    }
  }

  async function rename() {
    if (!ws) return;
    const name = window.prompt("Rename household", ws.name);
    if (!name?.trim() || name.trim() === ws.name) return;
    try {
      await renameWorkspace(name.trim());
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not rename.");
    }
  }

  async function leave() {
    if (!window.confirm("Leave this household? You'll start fresh in your own space. Shared tasks stay with the household.")) return;
    setBusy(true);
    try {
      await leaveWorkspace();
      toast.success("Left the household.");
      load();
      window.dispatchEvent(new CustomEvent("categories:changed"));
      window.dispatchEvent(new CustomEvent("tasks:changed"));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not leave.");
    } finally {
      setBusy(false);
    }
  }

  const shared = (ws?.members.length ?? 0) > 1;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2">
          <Home className="h-5 w-5 text-primary" /> Household
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Everyone in your household shares the same categories and tasks. Share your code so others
          can join, or enter a code to join theirs.
        </p>

        {ws && (
          <>
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">{ws.name}</span>
              <button onClick={rename} aria-label="Rename household" className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground">
                <Pencil className="h-3.5 w-3.5" />
              </button>
            </div>

            <div>
              <div className="mb-1.5 flex items-center gap-2 text-sm font-medium">
                <Users className="h-4 w-4" /> Members ({ws.members.length})
              </div>
              <ul className="space-y-1 text-sm text-muted-foreground">
                {ws.members.map((m) => (
                  <li key={m.id}>
                    {m.name}
                    {m.id === meId && <span className="text-xs"> (you)</span>}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <div className="mb-1.5 text-sm font-medium">Share code</div>
              <div className="flex items-center gap-2">
                <code className="rounded-lg border border-border bg-muted px-3 py-2 text-sm font-semibold tracking-widest">
                  {ws.joinCode}
                </code>
                <Button variant="outline" size="sm" onClick={copyCode}>
                  <Copy className="h-4 w-4" /> Copy
                </Button>
              </div>
            </div>
          </>
        )}

        <div className="border-t border-border pt-4">
          <div className="mb-1.5 text-sm font-medium">Join a household</div>
          <div className="flex items-center gap-2">
            <Input
              placeholder="Enter share code"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className="uppercase tracking-widest"
            />
            <Button onClick={join} disabled={busy || !code.trim()}>
              Join
            </Button>
          </div>
        </div>

        {shared && (
          <div className="border-t border-border pt-4">
            <Button variant="outline" size="sm" onClick={leave} disabled={busy}>
              <LogOut className="h-4 w-4" /> Leave household
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
