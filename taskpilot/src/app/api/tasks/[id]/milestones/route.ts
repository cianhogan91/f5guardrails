import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth";
import { canAccessTask, recomputeProgress } from "@/lib/tasks";

const schema = z.object({
  title: z.string().min(1).max(200),
  detail: z.string().max(500).optional(),
  estimatedMinutes: z.number().int().positive().max(100000).optional().nullable(),
});

export async function POST(req: NextRequest, ctx: RouteContext<"/api/tasks/[id]/milestones">) {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  if (!(await canAccessTask(id, userId))) return Response.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "A milestone title is required." }, { status: 400 });

  const count = await prisma.milestone.count({ where: { taskId: id } });
  const milestone = await prisma.milestone.create({
    data: {
      taskId: id,
      title: parsed.data.title.trim(),
      detail: parsed.data.detail ?? "",
      estimatedMinutes: parsed.data.estimatedMinutes ?? null,
      order: count,
    },
  });
  await recomputeProgress(id);
  return Response.json({ milestone });
}
