/**
 * A8 — Pipeline: runCycle(agentId) chains every stage built in A1-A7 into the
 * exact function Person 2's worker loop (lib/worker.ts, B5/B6) calls once per
 * due agent per tick.
 *
 * DISCOVER -> for each candidate: SCORE (novelty from CHECK MEMORY) ->
 *   below threshold  -> log reject, next candidate
 *   above threshold  -> highest-scoring passing candidate is the cycle's pick
 * -> GENERATE -> VALIDATE (retry generate() once on failure) -> PUBLISH +
 * STORE MEMORY, or log-and-skip if still invalid after the retry.
 *
 * Only the single top-scoring candidate is generated per cycle (per the
 * pipeline stage named "EDITORIAL DECISION ... select top candidate" in the
 * shared project context) — every other passing candidate is left for a later
 * cycle rather than also being generated, so Patch publishes at most one post
 * per cycle and the "next cycle" cadence stays meaningful.
 *
 * Contract: runCycle never throws for ordinary "nothing to publish" outcomes.
 * lib/worker.ts wraps the call in try/catch regardless, so an unexpected
 * throw here is logged and the schedule still advances — it just never
 * reaches that path in normal operation.
 */
import type { Pool } from "pg";
import { getPool } from "@/lib/db";
import { discover as defaultDiscover, type Candidate } from "@/lib/discover";
import { score, type ScoreResult } from "@/lib/score";
import { logReject } from "@/lib/reject";
import { checkMemory, writeMemory } from "@/lib/memory";
import { generate as defaultGenerate, type GeneratedDraft } from "@/lib/generate";
import { validate as defaultValidate } from "@/lib/validate";
import { PATCH } from "@/lib/persona";

const MAX_GENERATE_ATTEMPTS = 2; // initial attempt + 1 retry, per A7's retry cap
// Friendly UI label for the fact-check step (lib/validate.ts) — a display
// nickname for the model doing validation, not a literal product name.
const VALIDATOR_LABEL = "validator-mini";

export interface CycleResult {
  discovered: number;
  rejected: number;
  published: { repo: string; tag: string } | null;
  skipped: string | null; // reason the top candidate didn't get published, if any
}

export interface RunCycleDeps {
  pool?: Pool;
  /** Injectable so tests can exercise the retry/publish/skip wiring without a live LLM call or GitHub API. */
  discover?: typeof defaultDiscover;
  generate?: typeof defaultGenerate;
  validate?: typeof defaultValidate;
}

export async function runCycle(agentId: string, deps: RunCycleDeps = {}): Promise<CycleResult> {
  const pool = deps.pool ?? getPool();
  const discover = deps.discover ?? defaultDiscover;
  const generate = deps.generate ?? defaultGenerate;
  const validate = deps.validate ?? defaultValidate;
  const candidates = await discover();
  console.log(`[pipeline] agent=${agentId} discovered=${candidates.length} candidates`);

  let rejectedCount = 0;
  let best: { candidate: Candidate; result: ScoreResult } | null = null;

  for (const candidate of candidates) {
    const memory = await checkMemory(agentId, candidate.repo, pool);
    const result = score(candidate, { recentlyCovered: memory.recentlyCovered });

    if (!result.passed) {
      await logReject(agentId, candidate, result, pool);
      rejectedCount++;
      continue;
    }

    if (!best || result.score > best.result.score) {
      best = { candidate, result };
    }
  }

  if (!best) {
    console.log(`[pipeline] agent=${agentId} nothing passed scoring this cycle`);
    return { discovered: candidates.length, rejected: rejectedCount, published: null, skipped: "no candidate passed scoring" };
  }

  const { candidate } = best;
  const memory = await checkMemory(agentId, candidate.repo, pool);

  let draft: GeneratedDraft | null = null;
  let lastReason = "";
  let attemptsUsed = 0;
  for (let attempt = 1; attempt <= MAX_GENERATE_ATTEMPTS; attempt++) {
    attemptsUsed = attempt;
    const attempted = await generate(candidate, memory, { persona: PATCH });
    const verdict = await validate(attempted, candidate);
    if (verdict.valid) {
      draft = attempted;
      break;
    }
    lastReason = verdict.explanation || "failed fact-check";
    console.warn(
      `[pipeline] agent=${agentId} draft for ${candidate.repo} ${candidate.tag} failed validation ` +
        `(attempt ${attempt}/${MAX_GENERATE_ATTEMPTS}): ${lastReason}`,
    );
  }

  if (!draft) {
    // Log the failed attempt the same way a scoring rejection is logged, so
    // it's visible in the editorial trail rather than silently vanishing.
    await logReject(
      agentId,
      candidate,
      { score: best.result.score, breakdown: best.result.breakdown, passed: false, reason: `failed validation: ${lastReason}` },
      pool,
    );
    return {
      discovered: candidates.length,
      rejected: rejectedCount + 1,
      published: null,
      skipped: `validation failed after ${MAX_GENERATE_ATTEMPTS} attempts: ${lastReason}`,
    };
  }

  await pool.query(
    `INSERT INTO posts
       (agent_id, text, rationale, sources, candidate_repo, candidate_tag,
        score, score_breakdown, validation_attempts, validator_model)
     VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7, $8::jsonb, $9, $10)`,
    [
      agentId,
      draft.text,
      draft.rationale,
      JSON.stringify(draft.sources),
      candidate.repo,
      candidate.tag,
      best.result.score,
      JSON.stringify(best.result.breakdown),
      attemptsUsed,
      VALIDATOR_LABEL,
    ],
  );
  await writeMemory(agentId, candidate.repo, draft.rationale, draft.text.slice(0, 280), pool);

  console.log(`[pipeline] agent=${agentId} published ${candidate.repo} ${candidate.tag}`);
  return {
    discovered: candidates.length,
    rejected: rejectedCount,
    published: { repo: candidate.repo, tag: candidate.tag },
    skipped: null,
  };
}

export default runCycle;
