import { prisma } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth";

/** Everyone who can be assigned a task. Small-team app — returns all users. */
export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const users = await prisma.user.findMany({
    select: { id: true, name: true, email: true },
    orderBy: { name: "asc" },
  });
  return Response.json({ users });
}
