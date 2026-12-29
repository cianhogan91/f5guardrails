import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth";
import { connectFromCode } from "@/lib/google";

export async function GET(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.redirect(new URL("/login", req.url));

  const url = req.nextUrl;
  const error = url.searchParams.get("error");
  if (error) return NextResponse.redirect(new URL("/settings?google=denied", req.url));

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const expected = req.cookies.get("g_oauth_state")?.value;
  if (!code || !state || !expected || state !== expected) {
    return NextResponse.redirect(new URL("/settings?google=badstate", req.url));
  }

  try {
    await connectFromCode(userId, code);
  } catch (err) {
    console.error("[google] callback failed:", err);
    return NextResponse.redirect(new URL("/settings?google=error", req.url));
  }

  const res = NextResponse.redirect(new URL("/settings?google=connected", req.url));
  res.cookies.set("g_oauth_state", "", { path: "/", maxAge: 0 });
  return res;
}
