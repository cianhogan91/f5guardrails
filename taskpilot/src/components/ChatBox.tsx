"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Send, Sparkles } from "lucide-react";
import { Button, Input } from "@/components/ui";
import { api, type Section } from "@/lib/api";

type Msg = { role: "user" | "assistant"; content: string };

/** Natural-language input: "add food shop tomorrow" / "mark washing 50% done". */
export function ChatBox({ defaultSection = "WORK", onResult }: { defaultSection?: Section; onResult?: () => void }) {
  const [message, setMessage] = useState("");
  const [log, setLog] = useState<Msg[]>([]);
  const [busy, setBusy] = useState(false);

  async function send() {
    const text = message.trim();
    if (!text) return;
    setBusy(true);
    setLog((l) => [...l, { role: "user", content: text }]);
    setMessage("");
    try {
      const res = await api<{ reply: string }>("/api/chat", {
        method: "POST",
        body: JSON.stringify({ message: text, section: defaultSection }),
      });
      setLog((l) => [...l, { role: "assistant", content: res.reply }]);
      onResult?.();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong.";
      setLog((l) => [...l, { role: "assistant", content: msg }]);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="mb-2 flex items-center gap-2 text-sm font-medium">
        <Sparkles className="h-4 w-4 text-primary" /> Quick add with AI
      </div>
      {log.length > 0 && (
        <div className="mb-3 max-h-40 space-y-2 overflow-y-auto">
          {log.map((m, i) => (
            <div
              key={i}
              className={
                m.role === "user"
                  ? "ml-auto w-fit max-w-[85%] rounded-lg bg-primary/10 px-3 py-1.5 text-sm text-foreground"
                  : "mr-auto w-fit max-w-[85%] rounded-lg bg-muted px-3 py-1.5 text-sm text-muted-foreground"
              }
            >
              {m.content}
            </div>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <Input
          placeholder='e.g. "Prep Q3 deck, due Friday" or "washing is half done"'
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !busy && send()}
        />
        <Button size="sm" onClick={send} disabled={busy || !message.trim()}>
          <Send className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
