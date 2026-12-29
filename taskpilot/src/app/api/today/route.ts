import { prisma } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth";
import { cache } from "@/lib/cache";
import { taskInclude } from "@/lib/tasks";

/** Dashboard summary: what's due today, what's overdue, running timers, and counts. */
export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const payload = await cache.wrap(`today:${userId}`, 20, async () => {
    const now = new Date();
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    const open = await prisma.task.findMany({
      where: { OR: [{ ownerId: userId }, { assigneeId: userId }], status: { not: "DONE" } },
      include: taskInclude,
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
    });

    const overdue = open.filter((t) => t.dueDate && t.dueDate < now);
    const dueToday = open.filter((t) => t.dueDate && t.dueDate >= now && t.dueDate <= endOfToday);
    const activeTimers = open.filter((t) => t.timerEndsAt);

    const [total, done] = await Promise.all([
      prisma.task.count({ where: { OR: [{ ownerId: userId }, { assigneeId: userId }] } }),
      prisma.task.count({
        where: { OR: [{ ownerId: userId }, { assigneeId: userId }], status: "DONE" },
      }),
    ]);

    return {
      overdue,
      dueToday,
      activeTimers,
      stats: {
        total,
        done,
        open: total - done,
        coverage: total ? Math.round((done / total) * 100) : 0,
      },
    };
  });

  return Response.json(payload);
}
