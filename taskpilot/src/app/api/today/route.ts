import { prisma } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth";
import { taskInclude } from "@/lib/tasks";
import { currentWorkspaceId } from "@/lib/workspace";

/** Dashboard summary for the whole workspace: due today, overdue, running timers, counts. */
export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const workspaceId = await currentWorkspaceId(userId);

  const now = new Date();
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  const open = await prisma.task.findMany({
    where: { workspaceId, status: { not: "DONE" } },
    include: taskInclude,
    orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
  });

  const overdue = open.filter((t) => t.dueDate && t.dueDate < now);
  const dueToday = open.filter((t) => t.dueDate && t.dueDate >= now && t.dueDate <= endOfToday);
  const activeTimers = open.filter((t) => t.timerEndsAt);

  const [total, done] = await Promise.all([
    prisma.task.count({ where: { workspaceId } }),
    prisma.task.count({ where: { workspaceId, status: "DONE" } }),
  ]);

  return Response.json({
    overdue,
    dueToday,
    activeTimers,
    stats: { total, done, open: total - done, coverage: total ? Math.round((done / total) * 100) : 0 },
  });
}
