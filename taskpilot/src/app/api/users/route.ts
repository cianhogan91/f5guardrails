import { prisma } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth";
import { currentWorkspaceId } from "@/lib/workspace";

/** The people in your workspace — who a task can be assigned to. */
export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const workspaceId = await currentWorkspaceId(userId);

  const users = await prisma.user.findMany({
    where: { workspaceId },
    select: { id: true, name: true, email: true },
    orderBy: { name: "asc" },
  });
  return Response.json({ users });
}
