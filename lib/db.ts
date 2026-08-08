/**
 * Postgres access for the whole app.
 *
 * DB client decision (locked for B1, do not switch): node-postgres (`pg`) with
 * a single shared connection Pool. Raw SQL — no ORM — so the pipeline code
 * (Person 3's A4/A5) can write directly against the exact table/column names
 * Person 2's schema defines.
 *
 * The connection string comes from the DATABASE_URL environment variable, e.g.
 *   postgres://user:password@host:5432/dbname
 */
import { Pool } from "pg";

// Persist the pool across Next.js dev hot-reloads (each reload re-evaluates the
// module; without this we'd leak a new Pool every time).
const globalForPg = globalThis as unknown as { _patchPgPool?: Pool };

export function getPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Add it to .env.local (see .env.example).",
    );
  }

  if (!globalForPg._patchPgPool) {
    globalForPg._patchPgPool = new Pool({
      connectionString,
      max: 5,
      // Managed Postgres (Neon/Supabase/Railway) usually requires TLS. Enable
      // it via PGSSL=require; local Postgres typically doesn't need it.
      ssl:
        process.env.PGSSL === "require"
          ? { rejectUnauthorized: false }
          : undefined,
    });
  }
  return globalForPg._patchPgPool;
}

export interface DbHealth {
  ok: boolean;
  serverTime?: string;
  error?: string;
}

/** Lightweight connectivity probe used by GET /api/health. */
export async function checkDb(): Promise<DbHealth> {
  try {
    const res = await getPool().query<{ now: Date }>("SELECT NOW() AS now");
    return { ok: true, serverTime: new Date(res.rows[0].now).toISOString() };
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
}
