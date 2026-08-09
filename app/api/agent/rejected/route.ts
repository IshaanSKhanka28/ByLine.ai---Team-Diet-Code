import { NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

/** Categorize a reject reason by which pipeline stage produced it (lib/score.ts / lib/pipeline.ts). */
function categorize(reason: string): "hard_filter" | "below_threshold" | "failed_fact_check" {
  if (/^failed validation:/i.test(reason)) return "failed_fact_check";
  if (/^score .+ below threshold/i.test(reason)) return "below_threshold";
  return "hard_filter";
}

/**
 * GET /api/agent/rejected?agentId=...&limit=20
 * Returns: { rejected: [{ id, repo, tag, score, reason, category,
 *            evaluatedAt }] }
 *
 * Additive endpoint (not in the base spec) — surfaces the editorial "no"
 * pile with real, specific reasons, since the reject pile matters as much
 * as the publish pile for this persona. Reverse-chronological, capped at
 * `limit` (default 20, max 100).
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const agentId = url.searchParams.get("agentId");
  if (!isUuid(agentId)) {
    return NextResponse.json({ error: "Missing or invalid agentId" }, { status: 400 });
  }

  const rawLimit = Number(url.searchParams.get("limit") ?? DEFAULT_LIMIT);
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(1, Math.trunc(rawLimit)), MAX_LIMIT) : DEFAULT_LIMIT;

  try {
    const res = await getPool().query<{
      id: string;
      repo: string;
      tag: string | null;
      score: number | null;
      reason: string;
      evaluated_at: Date;
    }>(
      `SELECT id, repo, tag, score, reason, evaluated_at
       FROM rejected_candidates
       WHERE agent_id = $1
       ORDER BY evaluated_at DESC, id DESC
       LIMIT $2`,
      [agentId, limit],
    );

    const rejected = res.rows.map((r) => ({
      id: r.id,
      repo: r.repo,
      tag: r.tag,
      score: r.score,
      reason: r.reason,
      category: categorize(r.reason),
      evaluatedAt: new Date(r.evaluated_at).toISOString(),
    }));

    return NextResponse.json({ rejected }, { status: 200 });
  } catch (err) {
    console.error("[rejected] error:", (err as Error).message);
    return NextResponse.json({ error: "Failed to load rejected candidates" }, { status: 500 });
  }
}
