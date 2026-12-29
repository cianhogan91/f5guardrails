import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { createSession, hashPassword } from "@/lib/auth";

const schema = z.object({
  name: z.string().min(1).max(80),
  email: z.string().email().max(200),
  password: z.string().min(8).max(200),
});

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Name, a valid email, and an 8+ char password are required." }, { status: 400 });
  }
  const { name, email, password } = parsed.data;
  const normEmail = email.toLowerCase().trim();

  const existing = await prisma.user.findUnique({ where: { email: normEmail } });
  if (existing) {
    return Response.json({ error: "An account with that email already exists." }, { status: 409 });
  }

  const user = await prisma.user.create({
    data: { name: name.trim(), email: normEmail, passwordHash: await hashPassword(password) },
    select: { id: true, name: true, email: true },
  });

  // Seed a starter Personal "House" package so the app isn't empty on first login.
  const house = await prisma.taskPackage.create({
    data: { name: "House", section: "PERSONAL", userId: user.id },
  });
  const starter = [
    { title: "Clean dishes", estimatedMinutes: 20 },
    { title: "Food shop", estimatedMinutes: 45 },
    { title: "Washing", estimatedMinutes: 90 },
  ];
  await prisma.task.createMany({
    data: starter.map((t) => ({
      title: t.title,
      section: "PERSONAL" as const,
      packageId: house.id,
      ownerId: user.id,
      estimatedMinutes: t.estimatedMinutes,
    })),
  });

  await createSession(user.id);
  return Response.json({ user });
}
