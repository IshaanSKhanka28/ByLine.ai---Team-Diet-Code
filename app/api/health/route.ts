import { NextResponse } from "next/server";
import { checkDb } from "@/lib/db";

// Health must always reflect live state — never cache it.
export const dynamic = "force-dynamic";

/**
 * GET /api/health
 * 200 { status: "ok", db: "connected", serverTime } when Postgres is reachable.
 * 503 { status: "error", db: "unreachable", message } when it is not.
 */
export async function GET() {
  const health = await checkDb();

  if (health.ok) {
    return NextResponse.json(
      { status: "ok", db: "connected", serverTime: health.serverTime },
      { status: 200 },
    );
  }

  return NextResponse.json(
    { status: "error", db: "unreachable", message: health.error },
    { status: 503 },
  );
}
