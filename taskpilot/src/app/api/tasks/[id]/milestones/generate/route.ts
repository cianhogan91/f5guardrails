import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth";
import { canAccessTask, recomputeProgress, taskInclude } from "@/lib/tasks";
import { aiAvailable, generateMilestones } from "@/lib/ai";

export async function POST(_req: NextRequest, ctx: RouteContext<"/api/tasks/[id]/milestones/generate">) {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  if (!(await canAccessTask(id, userId))) return Response.json({ error: "Not found" }, { status: 404 });

  if (!aiAvailable()) {
    return Response.json(
      { error: "AI is not configured. Add ANTHROPIC_API_KEY to .env to enable suggestions." },
      { status: 503 },
    );
  }

  const task = await prisma.task.findUnique({
    where: { id },
    include: { category: { select: { name: true } } },
  });
  if (!task) return Response.json({ error: "Not found" }, { status: 404 });

  try {
    const milestones = await generateMilestones({
      title: task.title,
      description: task.description,
      categoryName: task.category?.name,
    });
    if (!milestones.length) {
      return Response.json({ error: "No milestones were suggested." }, { status: 422 });
    }
    // Replace any existing AI plan to avoid duplicates.
    await prisma.milestone.deleteMany({ where: { taskId: id } });
    await prisma.milestone.createMany({
      data: milestones.map((m, i) => ({
        taskId: id,
        title: m.title,
        detail: m.detail,
        order: i,
        estimatedMinutes: m.estimatedMinutes,
      })),
    });
    await recomputeProgress(id);
    const full = await prisma.task.findUnique({ where: { id }, include: taskInclude });
    return Response.json({ task: full });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "Could not generate milestones." },
      { status: 500 },
    );
  }
}
