import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth";
import { currentWorkspaceId } from "@/lib/workspace";

/** The current household: its name, shareable join code, and members. */
export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const workspaceId = await currentWorkspaceId(userId);

  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: {
      id: true,
      name: true,
      joinCode: true,
      members: { select: { id: true, name: true, email: true }, orderBy: { name: "asc" } },
    },
  });
  return Response.json({ workspace, meId: userId });
}

const patchSchema = z.object({ name: z.string().min(1).max(60) });

/** Rename the household. */
export async function PATCH(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const workspaceId = await currentWorkspaceId(userId);

  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "A name is required." }, { status: 400 });

  const workspace = await prisma.workspace.update({
    where: { id: workspaceId },
    data: { name: parsed.data.name.trim() },
    select: { id: true, name: true, joinCode: true },
  });
  return Response.json({ workspace });
}
