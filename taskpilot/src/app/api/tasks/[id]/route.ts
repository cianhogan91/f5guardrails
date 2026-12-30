import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth";
import { taskInclude, canAccessTask } from "@/lib/tasks";
import { invalidateUser } from "@/lib/cache";
import { syncTaskBestEffort, deleteTaskEvent } from "@/lib/google";
import { currentWorkspaceId } from "@/lib/workspace";

export async function GET(_req: NextRequest, ctx: RouteContext<"/api/tasks/[id]">) {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;

  if (!(await canAccessTask(id, userId))) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
  const task = await prisma.task.findUnique({ where: { id }, include: taskInclude });
  return Response.json({ task });
}

const patchSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(4000).optional(),
  status: z.enum(["TODO", "IN_PROGRESS", "DONE"]).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
  progress: z.number().int().min(0).max(100).optional(),
  dueDate: z.string().datetime().nullable().optional(),
  estimatedMinutes: z.number().int().positive().max(100000).nullable().optional(),
  assigneeId: z.string().nullable().optional(),
  categoryId: z.string().nullable().optional(),
});

export async function PATCH(req: NextRequest, ctx: RouteContext<"/api/tasks/[id]">) {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  if (!(await canAccessTask(id, userId))) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Invalid update." }, { status: 400 });
  const d = parsed.data;

  const data: Record<string, unknown> = {};
  if (d.title !== undefined) data.title = d.title.trim();
  if (d.description !== undefined) data.description = d.description;
  if (d.status !== undefined) data.status = d.status;
  if (d.priority !== undefined) data.priority = d.priority;
  if (d.progress !== undefined) data.progress = d.progress;
  if (d.dueDate !== undefined) data.dueDate = d.dueDate ? new Date(d.dueDate) : null;
  if (d.estimatedMinutes !== undefined) data.estimatedMinutes = d.estimatedMinutes;
  if (d.assigneeId !== undefined) data.assigneeId = d.assigneeId;
  if (d.categoryId !== undefined) {
    // Only honor a category the user actually owns.
    if (d.categoryId === null) {
      data.categoryId = null;
    } else {
      const workspaceId = await currentWorkspaceId(userId);
      const cat = await prisma.category.findFirst({ where: { id: d.categoryId, workspaceId }, select: { id: true } });
      if (cat) data.categoryId = cat.id;
    }
  }
  // Keep status and percent consistent when one is set manually.
  if (d.progress !== undefined && d.status === undefined) {
    data.status = d.progress >= 100 ? "DONE" : d.progress > 0 ? "IN_PROGRESS" : "TODO";
  }
  if (d.status === "DONE" && d.progress === undefined) data.progress = 100;

  const task = await prisma.task.update({ where: { id }, data, include: taskInclude });
  await syncTaskBestEffort(task.ownerId, id);
  invalidateUser(userId);
  return Response.json({ task });
}

export async function DELETE(_req: NextRequest, ctx: RouteContext<"/api/tasks/[id]">) {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  if (!(await canAccessTask(id, userId))) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
  const task = await prisma.task.findUnique({ where: { id }, select: { ownerId: true, googleEventId: true } });
  if (!task) return Response.json({ error: "Not found" }, { status: 404 });
  await prisma.task.delete({ where: { id } });
  await deleteTaskEvent(userId, task.googleEventId).catch(() => {});
  invalidateUser(userId);
  return Response.json({ ok: true });
}
