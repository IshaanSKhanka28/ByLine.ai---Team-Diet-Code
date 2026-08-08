/**
 * Next.js runs register() exactly once when the server process boots (in the
 * Node.js runtime). This is the single, well-defined place to start the
 * always-on worker loop so it lives for the life of the server process.
 *
 * Guarded to the nodejs runtime — the edge runtime can't hold a setInterval or
 * a pg connection.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startWorker } = await import("@/lib/worker");
    startWorker();
  }
}
