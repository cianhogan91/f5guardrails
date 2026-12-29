import { getSessionUserId } from "@/lib/auth";
import { twoWaySync } from "@/lib/google";
import { invalidateUser } from "@/lib/cache";

export async function POST() {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const result = await twoWaySync(userId);
    invalidateUser(userId);
    return Response.json({ ok: true, ...result });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "Sync failed." },
      { status: 400 },
    );
  }
}
