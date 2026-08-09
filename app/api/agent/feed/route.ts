import { NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { isUuid, normalizeSources } from "@/lib/validation";

export const dynamic = "force-dynamic";

/**
 * GET /api/agent/feed?agentId=...
 * Returns: { posts: [{ id, createdAt, text, rationale, sources, repo,
 *            tag, score, scoreBreakdown, validationAttempts,
 *            validatorModel }] }
 *
 * Reverse-chronological. createdAt is published_at as ISO 8601 UTC. IDs are the
 * stable DB uuids (never regenerated). Returns { posts: [] } when empty.
 *
 * score/scoreBreakdown/validationAttempts/validatorModel are additive beyond
 * the base spec (migrations/002_post_scoring.sql) and may be null for posts
 * published before that migration.
 */
export async function GET(req: Request) {
  const agentId = new URL(req.url).searchParams.get("agentId");
  if (!isUuid(agentId)) {
    return NextResponse.json({ error: "Missing or invalid agentId" }, { status: 400 });
  }

  try {
    const res = await getPool().query<{
      id: string;
      text: string;
      rationale: string | null;
      sources: unknown;
      published_at: Date;
      candidate_repo: string | null;
      candidate_tag: string | null;
      score: number | null;
      score_breakdown: unknown;
      validation_attempts: number | null;
      validator_model: string | null;
    }>(
      `SELECT id, text, rationale, sources, published_at, candidate_repo, candidate_tag,
              score, score_breakdown, validation_attempts, validator_model
       FROM posts
       WHERE agent_id = $1
       ORDER BY published_at DESC, id DESC`,
      [agentId],
    );

    const posts = res.rows.map((r) => ({
      id: r.id,
      createdAt: new Date(r.published_at).toISOString(),
      text: r.text,
      rationale: r.rationale ?? "",
      sources: normalizeSources(r.sources),
      repo: r.candidate_repo,
      tag: r.candidate_tag,
      score: r.score,
      scoreBreakdown: r.score_breakdown ?? null,
      validationAttempts: r.validation_attempts,
      validatorModel: r.validator_model,
    }));

    return NextResponse.json({ posts }, { status: 200 });
  } catch (err) {
    console.error("[feed] error:", (err as Error).message);
    return NextResponse.json({ error: "Failed to load feed" }, { status: 500 });
  }
}
