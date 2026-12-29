import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const section = req.nextUrl.searchParams.get("section")?.toUpperCase();
  const where: Record<string, unknown> = { userId };
  if (section && ["WORK", "BUSINESS", "PERSONAL"].includes(section)) where.section = section;

  const packages = await prisma.taskPackage.findMany({
    where,
    orderBy: { createdAt: "asc" },
    include: { _count: { select: { tasks: true } } },
  });
  return Response.json({ packages });
}

const schema = z.object({
  name: z.string().min(1).max(80),
  section: z.enum(["WORK", "BUSINESS", "PERSONAL"]),
});

export async function POST(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "A name and section are required." }, { status: 400 });

  const pkg = await prisma.taskPackage.create({
    data: { name: parsed.data.name.trim(), section: parsed.data.section, userId },
  });
  return Response.json({ package: pkg });
}
