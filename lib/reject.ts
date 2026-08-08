/**
 * A4 — Reject logging integration.
 *
 * Writes a candidate that failed filtering or scoring to rejected_candidates,
 * with the specific reason score() already produced (never a generic
 * "failed"). Uses the shared pg Pool from lib/db.ts (Person 2's B1/B2 work) so
 * this writes against the exact same schema the rest of the app reads from.
 */
import type { Pool } from "pg";
import { getPool } from "@/lib/db";
import type { Candidate } from "@/lib/discover";
import type { ScoreResult } from "@/lib/score";

/** Insert one rejected candidate. Throws on DB failure — caller decides how to handle it. */
export async function logReject(
  agentId: string,
  candidate: Candidate,
  result: ScoreResult,
  pool: Pool = getPool(),
): Promise<void> {
  if (result.passed) {
    throw new Error("logReject called with a passing ScoreResult — nothing to log");
  }
  await pool.query(
    `INSERT INTO rejected_candidates (agent_id, repo, tag, score, reason)
     VALUES ($1, $2, $3, $4, $5)`,
    [agentId, candidate.repo, candidate.tag, result.score, result.reason ?? "rejected"],
  );
}

export default logReject;
