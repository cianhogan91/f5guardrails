import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth";
import { notifyDeveloper } from "@/lib/notify";

const schema = z.object({
  page: z.string().min(1).max(300),
  description: z.string().min(1).max(4000),
  userAgent: z.string().max(500).optional(),
});

export async function POST(req: NextRequest) {
  const userId = await getSessionUserId(); // optional — reports allowed even if session expired
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Page and description are required." }, { status: 400 });

  const reporter = userId
    ? (await prisma.user.findUnique({ where: { id: userId }, select: { email: true } }))?.email
    : null;

  const bug = await prisma.bugReport.create({
    data: {
      userId: userId ?? null,
      page: parsed.data.page,
      description: parsed.data.description,
      userAgent: parsed.data.userAgent ?? "",
    },
  });

  await notifyDeveloper({ id: bug.id, page: bug.page, description: bug.description, reporter });
  return Response.json({ ok: true, id: bug.id });
}

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const bugs = await prisma.bugReport.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return Response.json({ bugs });
}
