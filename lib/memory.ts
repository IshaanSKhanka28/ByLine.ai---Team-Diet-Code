/**
 * A5 — Memory check + write.
 *
 * checkMemory() tells the pipeline whether a repo was covered recently (wired
 * into score()'s novelty input, replacing the earlier placeholder) and surfaces
 * any prior opinion so generation stays consistent with what Patch has already
 * said. writeMemory() records that after a post is published.
 */
import type { Pool } from "pg";
import { getPool } from "@/lib/db";

/** How far back "recently covered" looks, in hours. Configurable via env for demo pacing. */
const RECENT_WINDOW_HOURS = Number(process.env.MEMORY_RECENT_WINDOW_HOURS ?? 24);

export interface MemoryContext {
  recentlyCovered: boolean;
  /** Most recent prior opinion expressed about this repo, if any. */
  priorOpinion?: string;
  /** Most recent prior topic summary about this repo, if any. */
  priorTopicSummary?: string;
  /** When it was last covered, if ever. */
  lastCoveredAt?: string;
}

/** Look up whether `repo` was covered recently for this agent, and any prior opinion. */
export async function checkMemory(
  agentId: string,
  repo: string,
  pool: Pool = getPool(),
): Promise<MemoryContext> {
  const res = await pool.query<{
    topic_summary: string | null;
    opinion_expressed: string | null;
    covered_at: Date;
  }>(
    `SELECT topic_summary, opinion_expressed, covered_at
     FROM memory
     WHERE agent_id = $1 AND repo = $2
     ORDER BY covered_at DESC
     LIMIT 1`,
    [agentId, repo],
  );

  if (res.rows.length === 0) {
    return { recentlyCovered: false };
  }

  const row = res.rows[0];
  const coveredAt = new Date(row.covered_at);
  const hoursAgo = (Date.now() - coveredAt.getTime()) / (1000 * 60 * 60);

  return {
    recentlyCovered: hoursAgo <= RECENT_WINDOW_HOURS,
    priorOpinion: row.opinion_expressed ?? undefined,
    priorTopicSummary: row.topic_summary ?? undefined,
    lastCoveredAt: coveredAt.toISOString(),
  };
}

/** Record that a repo was covered, after a post is published. */
export async function writeMemory(
  agentId: string,
  repo: string,
  topicSummary: string,
  opinionExpressed: string,
  pool: Pool = getPool(),
): Promise<void> {
  await pool.query(
    `INSERT INTO memory (agent_id, repo, topic_summary, opinion_expressed)
     VALUES ($1, $2, $3, $4)`,
    [agentId, repo, topicSummary, opinionExpressed],
  );
}
