/**
 * runCycle — the single function the worker loop invokes once per due agent
 * per tick. This is the seam between Person 2's plumbing (the loop) and Person
 * 3's decision logic (the pipeline).
 *
 * B5 STUB: no-op body. Person 3's A8 replaces the body with the real
 * DISCOVER -> SCORE -> (reject | generate -> validate -> publish) pipeline.
 * The signature is fixed here so both sides agree:
 *
 *   runCycle(agentId: string): Promise<void>
 *
 * Contract: runCycle must not throw for ordinary "nothing to publish" outcomes;
 * the loop treats a throw as a cycle failure (logged, schedule still advances).
 */
export async function runCycle(agentId: string): Promise<void> {
  console.log(`[pipeline] runCycle stub for agent=${agentId} (no-op until A8 lands)`);
}
