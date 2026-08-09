import { NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

/**
 * GET /api/agent/status?agentId=...
 * Returns: { status, persona: { name, domain }, createdAt, lastCycleAt,
 *            nextCycleAt, discovered, rejected, published }
 *
 * lastCycleAt/nextCycleAt come from worker_state; published = count of posts;
 * rejected = count of rejected_candidates; discovered = published + rejected
 * (every candidate the agent has evaluated to a decision so far).
 * `status`, `persona`, and `createdAt` are additive beyond the base spec —
 * the dashboard uses all three directly.
 */
export async function GET(req: Request) {
  const agentId = new URL(req.url).searchParams.get("agentId");
  if (!isUuid(agentId)) {
    return NextResponse.json({ error: "Missing or invalid agentId" }, { status: 400 });
  }

  try {
    const pool = getPool();
    const [agent, ws, published, rejected] = await Promise.all([
      pool.query<{ persona_name: string; persona_domain: string; created_at: Date }>(
        `SELECT persona_name, persona_domain, created_at FROM agents WHERE id = $1`,
        [agentId],
      ),
      pool.query<{ last_cycle_at: Date | null; next_cycle_at: Date | null; status: string }>(
        `SELECT last_cycle_at, next_cycle_at, status FROM worker_state WHERE agent_id = $1`,
        [agentId],
      ),
      pool.query<{ c: number }>(`SELECT count(*)::int AS c FROM posts WHERE agent_id = $1`, [agentId]),
      pool.query<{ c: number }>(
        `SELECT count(*)::int AS c FROM rejected_candidates WHERE agent_id = $1`,
        [agentId],
      ),
    ]);

    if (agent.rows.length === 0 || ws.rows.length === 0) {
      return NextResponse.json({ error: "Unknown agentId" }, { status: 404 });
    }

    const publishedCount = published.rows[0].c;
    const rejectedCount = rejected.rows[0].c;
    const row = ws.rows[0];
    const personaRow = agent.rows[0];

    return NextResponse.json(
      {
        status: row.status,
        persona: { name: personaRow.persona_name, domain: personaRow.persona_domain },
        createdAt: new Date(personaRow.created_at).toISOString(),
        lastCycleAt: row.last_cycle_at ? new Date(row.last_cycle_at).toISOString() : null,
        nextCycleAt: row.next_cycle_at ? new Date(row.next_cycle_at).toISOString() : null,
        discovered: publishedCount + rejectedCount,
        rejected: rejectedCount,
        published: publishedCount,
      },
      { status: 200 },
    );
  } catch (err) {
    console.error("[status] error:", (err as Error).message);
    return NextResponse.json({ error: "Failed to load status" }, { status: 500 });
  }
}
