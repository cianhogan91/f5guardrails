import { prisma } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth";
import { currentWorkspaceId, createWorkspaceForUser, cleanupWorkspaceIfEmpty } from "@/lib/workspace";

/** Leave the current household and start fresh in a new personal workspace. */
export async function POST() {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const previous = await currentWorkspaceId(userId);
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
  await createWorkspaceForUser(userId, `${user?.name ?? "My"}'s space`); // switches the user
  await cleanupWorkspaceIfEmpty(previous);
  return Response.json({ ok: true });
}
