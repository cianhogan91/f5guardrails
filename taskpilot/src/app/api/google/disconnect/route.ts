import { getSessionUserId } from "@/lib/auth";
import { disconnect } from "@/lib/google";
import { invalidateUser } from "@/lib/cache";

export async function POST() {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });
  await disconnect(userId);
  invalidateUser(userId);
  return Response.json({ ok: true });
}
