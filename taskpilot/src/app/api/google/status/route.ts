import { getSessionUserId } from "@/lib/auth";
import { googleStatus } from "@/lib/google";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });
  return Response.json(await googleStatus(userId));
}
