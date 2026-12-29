import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth";
import { taskInclude } from "@/lib/tasks";
import { invalidateUser } from "@/lib/cache";
import { aiAvailable, parseChatIntent } from "@/lib/ai";
import { syncTaskBestEffort } from "@/lib/google";

const schema = z.object({
  message: z.string().min(1).max(2000),
  section: z.enum(["WORK", "BUSINESS", "PERSONAL"]).optional(),
});

export async function POST(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "A message is required." }, { status: 400 });

  if (!aiAvailable()) {
    return Response.json(
      { error: "Chat needs AI. Add ANTHROPIC_API_KEY to .env, or add tasks with the + button." },
      { status: 503 },
    );
  }

  const { message } = parsed.data;
  const defaultSection = parsed.data.section ?? "WORK";

  await prisma.chatMessage.create({ data: { userId, role: "user", content: message } });

  const tasks = await prisma.task.findMany({
    where: { OR: [{ ownerId: userId }, { assigneeId: userId }], status: { not: "DONE" } },
    select: { id: true, title: true, section: true },
    take: 50,
    orderBy: { createdAt: "desc" },
  });
  const packages = await prisma.taskPackage.findMany({
    where: { userId },
    select: { id: true, name: true, section: true },
  });

  let intent;
  try {
    intent = await parseChatIntent(message, { tasks, packages, defaultSection });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "Could not understand that." },
      { status: 500 },
    );
  }

  let createdTask = null;
  let updatedTask = null;

  if (intent.action === "create_task") {
    // Only honor a package the AI chose if it belongs to the user and matches the task's section.
    const chosen = intent.packageId
      ? packages.find((p) => p.id === intent.packageId && p.section === intent.section)
      : null;
    createdTask = await prisma.task.create({
      data: {
        title: intent.title.slice(0, 200),
        description: intent.description ?? "",
        section: intent.section,
        packageId: chosen?.id ?? null,
        ownerId: userId,
        dueDate: intent.dueDate ? new Date(intent.dueDate) : null,
        estimatedMinutes: intent.estimatedMinutes ?? null,
      },
      include: taskInclude,
    });
  } else if (intent.action === "update_progress") {
    const owned = tasks.find((t) => t.id === intent.taskId);
    if (owned) {
      const data: Record<string, unknown> = {};
      if (typeof intent.progress === "number") {
        data.progress = Math.max(0, Math.min(100, intent.progress));
        data.status = intent.progress >= 100 ? "DONE" : intent.progress > 0 ? "IN_PROGRESS" : "TODO";
      }
      if (intent.status) data.status = intent.status;
      updatedTask = await prisma.task.update({ where: { id: intent.taskId }, data, include: taskInclude });
    }
  }

  if (createdTask) await syncTaskBestEffort(userId, createdTask.id);
  if (updatedTask) await syncTaskBestEffort(userId, updatedTask.id);

  await prisma.chatMessage.create({ data: { userId, role: "assistant", content: intent.reply } });
  invalidateUser(userId);

  return Response.json({ reply: intent.reply, action: intent.action, createdTask, updatedTask });
}
