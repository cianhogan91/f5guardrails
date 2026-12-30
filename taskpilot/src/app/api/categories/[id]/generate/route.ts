import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth";
import { taskInclude } from "@/lib/tasks";
import { invalidateUser } from "@/lib/cache";
import { aiAvailable, generateTasksForCategory } from "@/lib/ai";
import { currentWorkspaceId } from "@/lib/workspace";

/** AI-generate a starter set of tasks for a category based on its name. */
export async function POST(_req: NextRequest, ctx: RouteContext<"/api/categories/[id]/generate">) {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const workspaceId = await currentWorkspaceId(userId);

  const category = await prisma.category.findFirst({ where: { id, workspaceId }, select: { id: true, name: true } });
  if (!category) return Response.json({ error: "Not found" }, { status: 404 });

  if (!aiAvailable()) {
    return Response.json(
      { error: "AI is not configured — add ANTHROPIC_API_KEY to generate tasks." },
      { status: 503 },
    );
  }

  let generated;
  try {
    generated = await generateTasksForCategory(category.name);
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "Could not generate tasks." },
      { status: 500 },
    );
  }

  if (!generated.length) return Response.json({ tasks: [], aiError: "No tasks were suggested." });

  await prisma.task.createMany({
    data: generated.map((t) => ({
      title: t.title,
      categoryId: category.id,
      workspaceId,
      ownerId: userId,
      estimatedMinutes: t.estimatedMinutes,
    })),
  });

  invalidateUser(userId);
  const tasks = await prisma.task.findMany({
    where: { categoryId: category.id, workspaceId },
    include: taskInclude,
    orderBy: { createdAt: "desc" },
    take: generated.length,
  });
  return Response.json({ tasks, aiError: null });
}
