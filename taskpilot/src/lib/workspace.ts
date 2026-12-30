import { prisma } from "./db";
import { seedBuiltinCategories } from "./tasks";

/** A short, shareable, reasonably-unique join code. */
function genCode(): string {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

async function uniqueJoinCode(): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const code = genCode();
    const exists = await prisma.workspace.findUnique({ where: { joinCode: code }, select: { id: true } });
    if (!exists) return code;
  }
  return genCode() + genCode();
}

/** Create a fresh workspace, make the user its member, and seed built-in categories. */
export async function createWorkspaceForUser(userId: string, name: string): Promise<string> {
  const ws = await prisma.workspace.create({ data: { name, joinCode: await uniqueJoinCode() } });
  await prisma.user.update({ where: { id: userId }, data: { workspaceId: ws.id } });
  await seedBuiltinCategories(ws.id);
  return ws.id;
}

/** Delete a workspace if it has no members and no tasks (categories cascade). */
export async function cleanupWorkspaceIfEmpty(workspaceId: string): Promise<void> {
  const [members, tasks] = await Promise.all([
    prisma.user.count({ where: { workspaceId } }),
    prisma.task.count({ where: { workspaceId } }),
  ]);
  if (members === 0 && tasks === 0) {
    await prisma.workspace.delete({ where: { id: workspaceId } }).catch(() => {});
  }
}

/** The user's current workspace id, creating a personal one if they have none. */
export async function currentWorkspaceId(userId: string): Promise<string> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { workspaceId: true, name: true } });
  if (user?.workspaceId) return user.workspaceId;
  return createWorkspaceForUser(userId, `${user?.name ?? "My"}'s space`);
}
