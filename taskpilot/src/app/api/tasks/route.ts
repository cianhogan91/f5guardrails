import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth";
import { taskInclude, recomputeProgress } from "@/lib/tasks";
import { invalidateUser } from "@/lib/cache";
import { aiAvailable, generateMilestones } from "@/lib/ai";
import { syncTaskBestEffort } from "@/lib/google";

export async function GET(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const section = req.nextUrl.searchParams.get("section")?.toUpperCase();
  const packageId = req.nextUrl.searchParams.get("packageId") ?? undefined;
  const where: Record<string, unknown> = {
    OR: [{ ownerId: userId }, { assigneeId: userId }],
  };
  if (section && ["WORK", "BUSINESS", "PERSONAL"].includes(section)) where.section = section;
  if (packageId) where.packageId = packageId;

  const tasks = await prisma.task.findMany({
    where,
    include: taskInclude,
    orderBy: [{ status: "asc" }, { dueDate: "asc" }, { createdAt: "desc" }],
  });
  return Response.json({ tasks });
}

const createSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(4000).optional(),
  section: z.enum(["WORK", "BUSINESS", "PERSONAL"]),
  packageId: z.string().optional().nullable(),
  assigneeId: z.string().optional().nullable(),
  dueDate: z.string().datetime().optional().nullable(),
  estimatedMinutes: z.number().int().positive().max(100000).optional().nullable(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
  generateMilestones: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "A title and a valid section are required." }, { status: 400 });
  }
  const d = parsed.data;

  const task = await prisma.task.create({
    data: {
      title: d.title.trim(),
      description: d.description ?? "",
      section: d.section,
      packageId: d.packageId ?? null,
      assigneeId: d.assigneeId ?? null,
      ownerId: userId,
      dueDate: d.dueDate ? new Date(d.dueDate) : null,
      estimatedMinutes: d.estimatedMinutes ?? null,
      priority: d.priority ?? "MEDIUM",
    },
  });

  let aiError: string | null = null;
  if (d.generateMilestones) {
    if (!aiAvailable()) {
      aiError = "AI is not configured — add ANTHROPIC_API_KEY to enable milestone suggestions.";
    } else {
      try {
        const milestones = await generateMilestones({
          title: task.title,
          description: task.description,
          section: task.section,
        });
        if (milestones.length) {
          await prisma.milestone.createMany({
            data: milestones.map((m, i) => ({
              taskId: task.id,
              title: m.title,
              detail: m.detail,
              order: i,
              estimatedMinutes: m.estimatedMinutes,
            })),
          });
          await recomputeProgress(task.id);
        }
      } catch (err) {
        aiError = err instanceof Error ? err.message : "Could not generate milestones.";
      }
    }
  }

  await syncTaskBestEffort(userId, task.id);
  invalidateUser(userId);
  const full = await prisma.task.findUnique({ where: { id: task.id }, include: taskInclude });
  return Response.json({ task: full, aiError });
}
