import { prisma } from "./db";

/** Standard shape returned to the client for a task. */
export const taskInclude = {
  milestones: { orderBy: { order: "asc" } },
  category: { select: { id: true, name: true, slug: true } },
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

/** Create the two built-in categories (Work, Business) in a new workspace. */
export async function seedBuiltinCategories(workspaceId: string): Promise<void> {
  await prisma.category.createMany({
    data: [
      { name: "Work", slug: "work", builtin: true, order: 0, workspaceId },
      { name: "Business", slug: "business", builtin: true, order: 1, workspaceId },
    ],
  });
}

/** The workspace's first category id, seeding the built-ins if it somehow has none. */
export async function defaultCategoryId(workspaceId: string): Promise<string> {
  const first = await prisma.category.findFirst({
    where: { workspaceId },
    orderBy: { order: "asc" },
    select: { id: true },
  });
  if (first) return first.id;
  await seedBuiltinCategories(workspaceId);
  const work = await prisma.category.findFirst({
    where: { workspaceId },
    orderBy: { order: "asc" },
    select: { id: true },
  });
  return work!.id;
}

/** True if the user may read/write this task (they share its workspace). */
export async function canAccessTask(taskId: string, userId: string): Promise<boolean> {
  const task = await prisma.task.findUnique({ where: { id: taskId }, select: { workspaceId: true } });
  if (!task) return false;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { workspaceId: true } });
  return !!user?.workspaceId && user.workspaceId === task.workspaceId;
}
