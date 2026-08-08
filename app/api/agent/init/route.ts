import { NextResponse } from "next/server";
import { getPool } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * POST /api/agent/init
 * Body: { persona: { name, domain } }
 * Returns: { agentId }
 *
 * Creates an agent + a worker_state row (status 'running', last_cycle_at null,
 * next_cycle_at now so the loop picks it up on the next tick).
 *
 * Idempotent-safe: if this persona (name+domain) already has a running worker,
 * we return that agentId instead of spinning up a second competing loop.
 */
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const persona = (body as { persona?: { name?: unknown; domain?: unknown } })?.persona;
  const name = typeof persona?.name === "string" ? persona.name.trim() : "";
  const domain = typeof persona?.domain === "string" ? persona.domain.trim() : "";

  if (!name || !domain) {
    return NextResponse.json(
      { error: "Body must be { persona: { name, domain } } with non-empty strings" },
      { status: 400 },
    );
  }

  const pool = getPool();
  try {
    // Reuse an already-running agent for the same persona rather than duplicate.
    const existing = await pool.query<{ id: string }>(
      `SELECT a.id
       FROM agents a
       JOIN worker_state w ON w.agent_id = a.id
       WHERE a.persona_name = $1 AND a.persona_domain = $2 AND w.status = 'running'
       ORDER BY a.created_at DESC
       LIMIT 1`,
      [name, domain],
    );
    if (existing.rows.length > 0) {
      return NextResponse.json({ agentId: existing.rows[0].id, reused: true }, { status: 200 });
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const agent = await client.query<{ id: string }>(
        `INSERT INTO agents (persona_name, persona_domain) VALUES ($1, $2) RETURNING id`,
        [name, domain],
      );
      const agentId = agent.rows[0].id;
      await client.query(
        `INSERT INTO worker_state (agent_id, last_cycle_at, next_cycle_at, status)
         VALUES ($1, NULL, now(), 'running')`,
        [agentId],
      );
      await client.query("COMMIT");
      return NextResponse.json({ agentId }, { status: 200 });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error("[init] error:", (err as Error).message);
    return NextResponse.json({ error: "Failed to initialize agent" }, { status: 500 });
  }
}
