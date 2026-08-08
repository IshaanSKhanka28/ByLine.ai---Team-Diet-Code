/**
 * In-process worker loop (B5 + B6).
 *
 * This is the whole reason the app must run on an always-on host (Railway/
 * Render) and not on serverless: a single Node process holds a setInterval that
 * keeps cycling every agent forever, with zero external triggers.
 *
 * Design notes:
 *  - Started once per process from instrumentation.ts's register().
 *  - Duplicate-start guarded via a global flag, so dev hot-reload / a second
 *    import can't spin up a competing loop.
 *  - Restart-safe: agents live in worker_state (DB). On boot we just start
 *    ticking; any status='running' agent is picked up and resumed — we never
 *    reset it or create a second loop for it.
 *  - Per-agent in-flight guard so a slow cycle isn't started again on the next
 *    tick (no overlap, no double-publish).
 *  - Each cycle is wrapped in try/catch; a thrown error is logged and the
 *    schedule still advances, so one bad cycle never wedges the loop.
 */
import { getPool } from "@/lib/db";
import { runCycle } from "@/lib/pipeline";

const TICK_MS = Number(process.env.WORKER_TICK_MS ?? 15_000);
const CYCLE_INTERVAL_MS = Number(process.env.CYCLE_INTERVAL_MS ?? 5 * 60_000);

interface WorkerState {
  started: boolean;
  timer?: ReturnType<typeof setInterval>;
  inFlight: Set<string>;
}

const g = globalThis as unknown as { __patchWorker?: WorkerState };

function workerState(): WorkerState {
  if (!g.__patchWorker) g.__patchWorker = { started: false, inFlight: new Set() };
  return g.__patchWorker;
}

/** Start the loop. Safe to call more than once — only the first call wins. */
export function startWorker(): void {
  const s = workerState();
  if (s.started) {
    console.log("[worker] start requested but loop already running in this process — skipping");
    return;
  }
  s.started = true;
  console.log(
    `[worker] starting loop (tick=${TICK_MS}ms, cycleInterval=${CYCLE_INTERVAL_MS}ms). ` +
      "Resuming any status='running' agents from worker_state.",
  );
  s.timer = setInterval(() => void tick(), TICK_MS);
  // Kick a first tick shortly after boot instead of waiting a full interval.
  setTimeout(() => void tick(), 1_000);
}

/** One scheduler pass: find due agents and launch their cycles. */
async function tick(): Promise<void> {
  const s = workerState();
  let due: Array<{ agent_id: string }>;
  try {
    const res = await getPool().query<{ agent_id: string }>(
      `SELECT agent_id FROM worker_state
       WHERE status = 'running'
         AND (next_cycle_at IS NULL OR next_cycle_at <= now())`,
    );
    due = res.rows;
  } catch (err) {
    // A read failure here is recoverable — just skip this tick.
    console.error("[worker] LOUD: failed to query due agents:", (err as Error).message);
    return;
  }

  for (const { agent_id } of due) {
    if (s.inFlight.has(agent_id)) continue; // previous cycle still running
    s.inFlight.add(agent_id);
    void runAgentCycle(agent_id).finally(() => s.inFlight.delete(agent_id));
  }
}

/** Run one agent's cycle and advance its schedule, success or failure. */
async function runAgentCycle(agentId: string): Promise<void> {
  const startedAt = Date.now();
  console.log(`[cycle] start agent=${agentId}`);
  try {
    await runCycle(agentId);
    console.log(`[cycle] success agent=${agentId} (${Date.now() - startedAt}ms)`);
  } catch (err) {
    console.error(`[cycle] failure agent=${agentId}:`, (err as Error).stack ?? String(err));
  } finally {
    try {
      await getPool().query(
        `UPDATE worker_state
         SET last_cycle_at = now(),
             next_cycle_at = now() + ($2::bigint * interval '1 millisecond')
         WHERE agent_id = $1`,
        [agentId, CYCLE_INTERVAL_MS],
      );
    } catch (err) {
      // Persistence failure is the highest-risk failure mode — log it loudly.
      console.error(
        `[worker] LOUD: failed to update worker_state for agent=${agentId}:`,
        (err as Error).message,
      );
    }
  }
}
