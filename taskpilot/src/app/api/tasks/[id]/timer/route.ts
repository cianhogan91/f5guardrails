import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth";
import { canAccessTask, taskInclude } from "@/lib/tasks";
import { invalidateUser } from "@/lib/cache";

const schema = z.object({
  durationSec: z.number().int().positive().max(60 * 60 * 24),
});

/** Start (or restart) a countdown for a task. Persisted so it survives reloads and syncs across devices. */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/tasks/[id]/timer">) {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  if (!(await canAccessTask(id, userId))) return Response.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "A positive durationSec is required." }, { status: 400 });

  const endsAt = new Date(Date.now() + parsed.data.durationSec * 1000);
  const task = await prisma.task.update({
    where: { id },
    data: { timerEndsAt: endsAt, timerDurationSec: parsed.data.durationSec },
    include: taskInclude,
  });
  invalidateUser(userId);
  return Response.json({ task });
}

/** Stop/clear the countdown. */
export async function DELETE(_req: NextRequest, ctx: RouteContext<"/api/tasks/[id]/timer">) {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  if (!(await canAccessTask(id, userId))) return Response.json({ error: "Not found" }, { status: 404 });

  const task = await prisma.task.update({
    where: { id },
    data: { timerEndsAt: null, timerDurationSec: null },
    include: taskInclude,
  });
  invalidateUser(userId);
  return Response.json({ task });
}
