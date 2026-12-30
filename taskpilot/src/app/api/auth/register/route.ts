import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { createSession, hashPassword } from "@/lib/auth";
import { createWorkspaceForUser } from "@/lib/workspace";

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

  // Every new account starts in its own workspace with the two built-in categories.
  await createWorkspaceForUser(user.id, `${user.name}'s space`);

  await createSession(user.id);
  return Response.json({ user });
}
