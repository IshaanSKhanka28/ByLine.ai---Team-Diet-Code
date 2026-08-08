# Deployment (B8)

The app is a **single Next.js server that also runs the background worker loop**
in-process. It must run on an **always-on** host. Do **not** use Vercel or any
sleep-on-idle free tier — serverless can't hold the persistent `setInterval`
loop, which would kill the autonomy requirement.

## What's already wired

- `render.yaml` — Render blueprint: always-on web service + managed Postgres,
  `healthCheckPath: /api/health`, runs migrations on every build.
- `npm run migrate` — idempotent schema migrations (`migrations/*.sql`).
- Worker loop starts automatically on server boot via `instrumentation.ts`.

## Environment variables

| Var                 | Required | Notes                                                        |
| ------------------- | -------- | ------------------------------------------------------------ |
| `DATABASE_URL`      | yes      | Postgres connection string.                                  |
| `PGSSL`             | managed  | Set to `require` for managed Postgres (Neon/Supabase/Render).|
| `GITHUB_TOKEN`      | yes*     | Raises GitHub rate limit for discovery. Classic PAT, no scopes needed. |
| `GEMINI_API_KEY`    | yes*     | Gemini API key for generation (A6) + validation (A7). Free at aistudio.google.com. |
| `WORKER_TICK_MS`    | no       | How often the loop checks for due agents. Default 15000.     |
| `CYCLE_INTERVAL_MS` | no       | Gap between an agent's cycles. Default 300000 (5 min).       |

\* Not needed for the app to boot / `/api/health`, but required for the pipeline
to actually discover and publish.

## Deploy on Render (recommended — blueprint included)

1. Push this repo to GitHub.
2. Render → **New → Blueprint** → select the repo. It reads `render.yaml`.
3. Provision. Render creates `patch-db` and injects `DATABASE_URL` automatically.
4. In the `patch-web` service → **Environment**, set the two secrets:
   `GITHUB_TOKEN`, `GEMINI_API_KEY`.
5. Deploy. The build runs `npm run migrate`, so tables are created on first deploy.

## Deploy on Railway (alternative)

1. Railway → **New Project → Deploy from GitHub repo**.
2. Add a **Postgres** plugin; Railway sets `DATABASE_URL`.
3. Set env vars: `PGSSL=require`, `GITHUB_TOKEN`, `GEMINI_API_KEY`.
4. Set the service commands:
   - Build: `npm install && npm run build && npm run migrate`
   - Start: `npm run start`
5. Ensure the service is on an always-on plan (not a sleeping tier).

## Verify autonomy after deploy (B8 acceptance)

Initialize an agent once:

```bash
curl -X POST https://<your-app>/api/agent/init \
  -H 'content-type: application/json' \
  -d '{"persona":{"name":"Patch","domain":"AI/ML developer tooling"}}'
```

Then poll status **twice, several minutes apart, with no calls in between**, and
confirm `lastCycleAt` / `nextCycleAt` advance on their own:

```bash
curl "https://<your-app>/api/agent/status?agentId=<agentId>"
```

If the timestamps moved forward with no manual requests between the two polls,
the always-on loop is working.
