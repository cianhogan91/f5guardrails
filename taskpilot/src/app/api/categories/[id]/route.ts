import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth";
import { invalidateUser } from "@/lib/cache";
import { currentWorkspaceId } from "@/lib/workspace";

const patchSchema = z.object({ name: z.string().min(1).max(60) });

export async function PATCH(req: NextRequest, ctx: RouteContext<"/api/categories/[id]">) {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const workspaceId = await currentWorkspaceId(userId);

  const owned = await prisma.category.findFirst({ where: { id, workspaceId }, select: { id: true } });
  if (!owned) return Response.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "A name is required." }, { status: 400 });

  // Rename only; the slug (and any links to it) stays stable.
  const category = await prisma.category.update({
    where: { id },
    data: { name: parsed.data.name.trim() },
    include: { _count: { select: { tasks: true } } },
  });
  invalidateUser(userId);
  return Response.json({ category });
}

export async function DELETE(_req: NextRequest, ctx: RouteContext<"/api/categories/[id]">) {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const workspaceId = await currentWorkspaceId(userId);

  const owned = await prisma.category.findFirst({ where: { id, workspaceId }, select: { id: true } });
  if (!owned) return Response.json({ error: "Not found" }, { status: 404 });

  const count = await prisma.category.count({ where: { workspaceId } });
  if (count <= 1) {
    return Response.json({ error: "You need at least one category." }, { status: 400 });
  }

  // Move this category's tasks to another category so nothing is orphaned.
  const fallback = await prisma.category.findFirst({
    where: { workspaceId, id: { not: id } },
    orderBy: { order: "asc" },
    select: { id: true },
  });
  if (fallback) {
    await prisma.task.updateMany({ where: { categoryId: id, workspaceId }, data: { categoryId: fallback.id } });
  }
  await prisma.category.delete({ where: { id } });
  invalidateUser(userId);
  return Response.json({ ok: true });
}
