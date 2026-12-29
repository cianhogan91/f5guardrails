import { prisma } from "./db";

/** Standard shape returned to the client for a task. */
export const taskInclude = {
  milestones: { orderBy: { order: "asc" } },
  package: { select: { id: true, name: true } },
  assignee: { select: { id: true, name: true, email: true } },
  owner: { select: { id: true, name: true, email: true } },
} as const;

/**
 * Recompute a task's percent + status from its milestones. When a task has
 * milestones, progress is driven by how many are done. Tasks with no milestones
 * keep whatever progress/status was set manually.
 */
export async function recomputeProgress(taskId: string): Promise<void> {
  const milestones = await prisma.milestone.findMany({
    where: { taskId },
    select: { done: true },
  });
  if (milestones.length === 0) return;

  const done = milestones.filter((m) => m.done).length;
  const progress = Math.round((done / milestones.length) * 100);
  const status = progress >= 100 ? "DONE" : progress > 0 ? "IN_PROGRESS" : "TODO";

  await prisma.task.update({
    where: { id: taskId },
    data: { progress, status },
  });
}

/** True if the user may read/write this task (owner or assignee). */
export async function canAccessTask(taskId: string, userId: string): Promise<boolean> {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    select: { ownerId: true, assigneeId: true },
  });
  if (!task) return false;
  return task.ownerId === userId || task.assigneeId === userId;
}
