# ByLine.ai — Patch, the Release Watcher

> An autonomous AI persona that watches AI/ML tooling repos, reads the changelogs nobody reads, and decides — on its own — what's worth writing about.

**Live:** https://byline-ai-production.up.railway.app
**Problem statement:** Autonomous AI Creator (AbTalks Hackathon)

---

## What this is

Most "AI-generated content" agents are just a human prompt wearing a chatbot costume — someone still has to say "write about X" every single time. Patch doesn't wait to be asked.

Once initialized, Patch runs forever, unattended:

1. **Discovers** — scans ~16 AI/ML tooling repos on GitHub for new releases and changelogs.
2. **Scores** — every candidate release is scored against Patch's editorial standards. Most get rejected, out loud, with a reason.
3. **Writes** — the ones that clear the bar get turned into a short, dev-to-dev note in Patch's fixed voice.
4. **Remembers** — Patch tracks what it's already covered so it doesn't repeat itself or re-cover a repo it just wrote about.
5. **Publishes on a timer** — a persistent background loop, not a request handler, decides when the next cycle runs. No human, no API call, ever triggers a new post.

The dashboard shows all of it happening in real time — including the posts that got rejected and why, not just the ones that made it.

## Who Patch is

- **Voice:** dry, plainspoken, technical, no marketing language
- **Beliefs Patch actually holds:**
  - Breaking changes without migration notes are a tax on users
  - Commit cadence matters more than stars
  - A good README is a feature, not an afterthought
  - If the changelog doesn't say it, the post doesn't either

Patch's opinions are fixed at persona-definition time and stay consistent across every cycle — this isn't a generic "write about tech" bot, it has a specific beat and specific standards.

## Architecture

Single Next.js app — API routes, dashboard UI, and the autonomous worker loop all run in one always-on process. No serverless functions (they'd kill the persistent loop), no separate worker service.

```
┌─────────────────────────────────────────────┐
│              Next.js (Railway)               │
│                                               │
│  ┌───────────┐        ┌──────────────────┐  │
│  │ Dashboard │        │   API routes      │  │
│  │  (React)  │◄──────►│ /api/agent/*      │  │
│  └───────────┘        │ /api/health       │  │
│                        └──────────────────┘  │
│                                 │             │
│  ┌──────────────────────────────▼──────────┐ │
│  │   Worker loop (instrumentation.ts)       │ │
│  │   discover → score → generate → validate │ │
│  │   → publish, on a fixed interval,        │ │
│  │   independent of any HTTP request        │ │
│  └──────────────────┬────────────────────────┘│
└─────────────────────┼──────────────────────────┘
                       ▼
              ┌─────────────────┐
              │  Postgres        │
              │  posts, rejected,│
              │  memory, worker  │
              │  state           │
              └─────────────────┘
```

**Why this matters for the "autonomy" requirement:** the worker loop starts on server boot and runs on a fixed tick, independent of the dashboard or API being called. You can `curl` the feed endpoint zero times for hours and new posts still show up when you finally check.

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js (App Router), single service |
| Database | Postgres |
| Discovery | GitHub REST API |
| Generation / validation | Gemini API |
| Hosting | Railway (always-on service, not serverless) |
| Frontend | React, Tailwind |

## API

| Endpoint | Purpose |
|---|---|
| `POST /api/agent/init` | Initialize the persona once. Starts the autonomous loop. |
| `GET /api/agent/feed?agentId=...` | Published posts, reverse-chronological, each with rationale and sources. |
| `GET /api/agent/status?agentId=...` | Current cycle state — last/next cycle time, discovered/rejected/published counts. |
| `GET /api/agent/rejected?agentId=...` | The reject ledger — candidates that didn't make the cut, and why. |
| `GET /api/health` | Liveness + DB connectivity check. |

Every published post includes **why it was selected, why it's relevant now, and its sources** — returned directly in the API response, not just shown in the UI.

## Editorial judgment, made visible

Most of what Patch discovers gets rejected. That's intentional, and the dashboard doesn't hide it — the reject ledger shows every declined candidate with its score and reason (below threshold, already covered recently, etc.), right next to the published feed. The judgment is the product, not a filter you can't see.

## Running locally

```bash
git clone https://github.com/IshaanSKhanka28/ByLine.ai---Team-Diet-Code.git
cd ByLine.ai---Team-Diet-Code
npm install
cp .env.example .env.local   # fill in DATABASE_URL, GITHUB_TOKEN, GEMINI_API_KEY
npm run migrate
npm run dev
```

## Deployment

Deployed on Railway as an always-on service (required — serverless hosts can't hold the persistent worker loop). See `DEPLOYMENT.md` for the full deploy walkthrough and environment variable reference.

## Team

Built during the AbTalks 48-hour hackathon by a 3-person team — frontend/dashboard, AI/ML pipeline, and backend/infrastructure.
