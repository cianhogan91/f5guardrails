import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth";
import { currentWorkspaceId, cleanupWorkspaceIfEmpty } from "@/lib/workspace";

const schema = z.object({ code: z.string().min(4).max(20) });

/** Join an existing household by its share code. */
export async function POST(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Enter a share code." }, { status: 400 });
  const code = parsed.data.code.trim().toUpperCase();

  const target = await prisma.workspace.findUnique({ where: { joinCode: code }, select: { id: true, name: true } });
  if (!target) return Response.json({ error: "No household found for that code." }, { status: 404 });

  const previous = await currentWorkspaceId(userId);
  if (previous === target.id) {
    return Response.json({ ok: true, workspace: target });
  }

  await prisma.user.update({ where: { id: userId }, data: { workspaceId: target.id } });
  await cleanupWorkspaceIfEmpty(previous); // drop the now-empty personal workspace
  return Response.json({ ok: true, workspace: target });
}
