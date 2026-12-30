import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth";
import { invalidateUser } from "@/lib/cache";
import { slugify } from "@/lib/utils";
import { currentWorkspaceId } from "@/lib/workspace";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const workspaceId = await currentWorkspaceId(userId);

  const categories = await prisma.category.findMany({
    where: { workspaceId },
    orderBy: { order: "asc" },
    include: { _count: { select: { tasks: true } } },
  });
  return Response.json({ categories });
}

const schema = z.object({ name: z.string().min(1).max(60) });

/** Create a category with a per-user-unique slug. */
export async function POST(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "A category name is required." }, { status: 400 });
  const name = parsed.data.name.trim();
  const workspaceId = await currentWorkspaceId(userId);

  const existing = await prisma.category.findMany({ where: { workspaceId }, select: { slug: true, order: true } });
  const used = new Set(existing.map((c) => c.slug));
  const base = slugify(name);
  let slug = base;
  for (let i = 2; used.has(slug); i++) slug = `${base}-${i}`;
  const order = existing.reduce((max, c) => Math.max(max, c.order), -1) + 1;

  const category = await prisma.category.create({
    data: { name, slug, order, workspaceId },
    include: { _count: { select: { tasks: true } } },
  });
  invalidateUser(userId);
  return Response.json({ category });
}
