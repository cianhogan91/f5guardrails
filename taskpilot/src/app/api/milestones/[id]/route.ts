import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth";
import { canAccessTask, recomputeProgress } from "@/lib/tasks";
import { invalidateUser } from "@/lib/cache";

const schema = z.object({
  done: z.boolean().optional(),
  title: z.string().min(1).max(200).optional(),
  detail: z.string().max(500).optional(),
});

async function loadTaskId(milestoneId: string): Promise<string | null> {
  const m = await prisma.milestone.findUnique({
    where: { id: milestoneId },
    select: { taskId: true },
  });
  return m?.taskId ?? null;
}

export async function PATCH(req: NextRequest, ctx: RouteContext<"/api/milestones/[id]">) {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;

  const taskId = await loadTaskId(id);
  if (!taskId || !(await canAccessTask(taskId, userId))) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Invalid update." }, { status: 400 });

  const milestone = await prisma.milestone.update({ where: { id }, data: parsed.data });
  await recomputeProgress(taskId);
  invalidateUser(userId);
  return Response.json({ milestone });
}

export async function DELETE(_req: NextRequest, ctx: RouteContext<"/api/milestones/[id]">) {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;

  const taskId = await loadTaskId(id);
  if (!taskId || !(await canAccessTask(taskId, userId))) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.milestone.delete({ where: { id } });
  await recomputeProgress(taskId);
  invalidateUser(userId);
  return Response.json({ ok: true });
}
