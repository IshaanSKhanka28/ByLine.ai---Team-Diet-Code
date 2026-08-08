/**
 * Migration runner: applies every migrations/*.sql in filename order, exactly
 * once, tracked in a schema_migrations table. Idempotent — re-running is safe.
 *
 * Usage:
 *   npm run migrate            (loads .env.local if present)
 *   DATABASE_URL=... npm run migrate   (CI / managed deploy)
 */
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

// Minimal .env.local loader so local `npm run migrate` just works. In managed
// deploys DATABASE_URL is already in the environment and this is a no-op.
function loadEnvLocal() {
  if (!existsSync(".env.local")) return;
  for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    const key = m[1];
    const val = m[2].replace(/^["']|["']$/g, "");
    if (!(key in process.env)) process.env[key] = val;
  }
}

loadEnvLocal();

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("DATABASE_URL is not set. Add it to .env.local or the environment.");
  process.exit(1);
}

const client = new pg.Client({
  connectionString,
  ssl: process.env.PGSSL === "require" ? { rejectUnauthorized: false } : undefined,
});

const dir = "migrations";
const files = readdirSync(dir)
  .filter((f) => f.endsWith(".sql"))
  .sort();

await client.connect();
await client.query(
  `CREATE TABLE IF NOT EXISTS schema_migrations (
     name text PRIMARY KEY,
     applied_at timestamptz NOT NULL DEFAULT now()
   )`,
);
const applied = new Set(
  (await client.query("SELECT name FROM schema_migrations")).rows.map((r) => r.name),
);

for (const file of files) {
  if (applied.has(file)) {
    console.log(`skip   ${file} (already applied)`);
    continue;
  }
  const sql = readFileSync(join(dir, file), "utf8");
  console.log(`apply  ${file} ...`);
  try {
    await client.query("BEGIN");
    await client.query(sql);
    await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [file]);
    await client.query("COMMIT");
    console.log(`  ok   ${file}`);
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(`  FAIL ${file}: ${err.message}`);
    await client.end();
    process.exit(1);
  }
}

await client.end();
console.log("migrations complete");
