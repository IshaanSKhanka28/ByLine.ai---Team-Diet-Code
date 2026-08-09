# Autonomous AI Creator — Team Prompt Packs

**Persona:** Patch — an open-source release-watcher that tracks GitHub AI/ML tooling releases
**Stack:** Next.js (single app, API routes as backend) · Postgres (managed) · Claude API · GitHub REST API · in-process interval loop · Railway/Render (always-on tier, not Vercel)

---

## How to use this document

Each person gets one section: a step-by-step task guide, then a numbered sequence of ready-to-paste prompts for a coding agent (Claude Code, Cursor, etc.). Within one coding session, paste the **Shared Project Context** block below once at the start, then work through your prompts in order — the agent should retain context between them in the same session. Every prompt also ends with the **Standard Closing** block; paste that after every individual prompt, even later ones, so the agent doesn't skip the "inspect first, report back" discipline.

Don't skip ahead to the next prompt if the current one didn't pass. Review the agent's output against that prompt's Acceptance Criteria before moving on.

---

## Shared Project Context

*(Paste once at the start of each session, before your first prompt)*

```
We're building "Autonomous AI Creator" for a 48-hour hackathon. It's an AI
persona called Patch — an open-source release-watcher that tracks GitHub AI/ML
tooling releases, decides which are worth covering, writes about them in a
consistent voice, remembers what it's already covered, and keeps publishing on
a schedule with zero further human input after a single init call.

Required API contract:
POST /api/agent/init   body: { persona: { name, domain } }  ->  { agentId }
GET  /api/agent/feed?agentId=...  ->  { posts: [{ id, createdAt, text, rationale, sources }] }
Feed rules: reverse-chronological, unique post IDs, ISO 8601 UTC timestamps,
previously returned posts must never disappear, return { posts: [] } if empty.

Stack: single Next.js app (API routes double as the backend — no separate
backend service), Postgres (managed instance), Claude API for generation,
GitHub REST API for discovery, an in-process interval loop as the background
worker (not serverless, not a separate cron/queue service), deployed on an
always-on tier (Railway or Render) — never Vercel, since Vercel's serverless
functions cannot host a persistent background loop and that would kill the
autonomy requirement.

The autonomous loop: DISCOVER (pull recent GitHub releases) -> COLLECT
(grab changelog + repo metadata) -> NORMALIZE (flatten into one internal
shape) -> FILTER (cheap rule-based cuts: no empty changelog, no low-activity
repos, no already-covered releases) -> SCORE (weighted formula on changelog
substance, breaking-change signal, relevance, novelty) -> EDITORIAL DECISION
(below threshold -> reject, reason logged to DB; above threshold -> select
top candidate) -> CHECK MEMORY (has this repo been covered recently? any
standing opinion to stay consistent with?) -> GENERATE (Claude call using
persona spec + candidate + memory context) -> VALIDATE (does the draft only
state facts present in the source changelog?) -> PUBLISH (write post +
rationale + sources to DB) -> STORE MEMORY -> WAIT until next cycle -> repeat.

Postgres schema:
agents(id, persona_name, persona_domain, created_at)
posts(id, agent_id, text, rationale, sources, candidate_repo, candidate_tag, published_at)
rejected_candidates(id, agent_id, repo, tag, score, reason, evaluated_at)
memory(id, agent_id, repo, topic_summary, opinion_expressed, covered_at)
worker_state(agent_id, last_cycle_at, next_cycle_at, status)

Patch's persona: dry, plainspoken, dev-to-dev, no marketing language. Standing
opinions: breaking changes without migration notes are a tax on users, commit
cadence matters more than stars, a good README is a feature not an
afterthought. It likes: first release after a long gap, well-documented
breaking changes, real adoption milestones. It rejects: empty-changelog point
releases, pre-releases, low-activity repos, anything without a real diff
behind it.
```

## Standard Closing

*(Paste after every prompt below, including later ones in the same session)*

```
Before changing anything: inspect the existing repository and understand the
current implementation. Do not modify files until you understand what's
already there. Implement only the task described above — nothing extra, no
unrelated refactors. After implementing, run any relevant tests or build
checks. Report back: which files you changed, what behavior you added, what
tests you ran and their results, and anything left unresolved. If completing
this task would require something not listed above — a new table, a new
service, a changed API contract, a different library than what's specified —
stop and ask before proceeding.
```

---

# PERSON 1 — Frontend / Dashboard

### Your job in one line
Make the autonomy visible. Someone looking at your dashboard for 10 seconds should think "this is actually running by itself" without you explaining it.

### Task order
1. Scaffold + layout
2. Feed component (mock data first — don't wait on Person 2)
3. Status/identity panel (mock data)
4. Rationale + sources display
5. Swap mock data for real `/api/agent/feed` and `/api/agent/status` calls
6. Loading / error / empty states
7. Demo polish

### Dependencies
You can build almost everything against fake data. Only step 5 needs Person 2's endpoints to actually exist — agree on the JSON shape with them in the first hour so you're not blocked.

### Definition of Done
Dashboard renders a real, live feed that updates on poll, shows a status panel (last cycle / next cycle / discovered / rejected / published counts), handles empty and error states gracefully, and tells the "autonomy" story visually without a caption explaining it.

### What you should NOT touch
Scoring logic, prompt design, DB schema, worker loop internals. You consume the API contract — you don't redesign it.

---

**F1 — Project scaffold**

```
Role: Frontend engineer on a 3-person hackathon team.

Task: Set up the Next.js app that will serve as both frontend and backend for
this project (App Router). Create a clean base layout with a page for the
dashboard at "/". Add a simple header showing a placeholder agent name and
domain. Use Tailwind CSS for styling. No component library needed yet.

Files to inspect: repository root (check if Next.js is already scaffolded by
a teammate before creating a new one).

Expected behavior: Running the dev server shows a blank dashboard page with a
header.

Technical constraints: Next.js App Router, Tailwind CSS, no additional UI
frameworks yet.

Acceptance criteria: `npm run dev` serves a page with a header at "/" with no
console errors.

Testing requirements: Manual check in browser — page loads, no console errors.

What NOT to change: Don't add API routes yet — that's Person 2's territory.
```
*(append Standard Closing)*

---

**F2 — Feed component with mock data**

```
Role: Frontend engineer on a 3-person hackathon team, continuing the
dashboard.

Task: Build a Feed component that renders a reverse-chronological list of
post cards. Each card shows: post text, a formatted timestamp, and a
collapsed/expandable section for rationale and sources (build the UI now,
wire it in F4). Use a local mock array of 4-5 fake posts matching this shape:
{ id, createdAt, text, rationale, sources: [url, ...] }.

Files to inspect: the dashboard page and layout from F1.

Expected behavior: Dashboard shows a scrollable list of post cards, newest
first, styled clearly and readably.

Technical constraints: Next.js/React, Tailwind. Keep the mock data in a
separate file (e.g. mockPosts.ts) so it's trivial to delete later.

Acceptance criteria: Feed renders all mock posts in reverse-chron order with
readable timestamps.

Testing requirements: Manual visual check — order is correct, no layout
breakage with long post text.

What NOT to change: Don't call any real API yet.
```
*(append Standard Closing)*

---

**F3 — Status / agent identity panel**

```
Role: Frontend engineer on a 3-person hackathon team, continuing the
dashboard.

Task: Build a status panel showing: agent name ("Patch"), domain, current
status (e.g. "running"), last cycle timestamp, next cycle timestamp, and
three counters — topics discovered, rejected, published. Use a local mock
object for now matching: { persona: { name, domain }, status, lastCycleAt,
nextCycleAt, discovered, rejected, published }.

Files to inspect: dashboard page/layout from F1, feed component from F2 (for
layout placement — status panel likely sits above or beside the feed).

Expected behavior: Status panel renders clearly above/beside the feed with
all fields populated from mock data.

Technical constraints: Next.js/React, Tailwind. Mock data in a separate file.

Acceptance criteria: All six status fields render correctly and update if the
mock object is edited.

Testing requirements: Manual visual check.

What NOT to change: Don't build real polling yet.
```
*(append Standard Closing)*

---

**F4 — Wire rationale + sources display**

```
Role: Frontend engineer on a 3-person hackathon team, continuing the
dashboard.

Task: Finish the rationale/sources UI in each post card from F2. Rationale
should be visible or one-click-expandable (your call — pick whichever reads
better). Sources should render as clickable links, opening in a new tab.

Files to inspect: Feed component from F2.

Expected behavior: Every post card clearly shows why it was published and
where the info came from, without cluttering the main feed view.

Technical constraints: Next.js/React, Tailwind. No new dependencies needed.

Acceptance criteria: Rationale and sources are visible/expandable per card;
source links are clickable and open in a new tab.

Testing requirements: Manual check across a few mock posts with varying
rationale/source lengths.

What NOT to change: Feed ordering logic or card structure from F2 beyond
what's needed here.
```
*(append Standard Closing)*

---

**F5 — Real API integration**

```
Role: Frontend engineer on a 3-person hackathon team, integrating with the
real backend.

Task: Replace the mock data in the Feed and Status components with real
fetch calls to GET /api/agent/feed?agentId=... and GET
/api/agent/status?agentId=... (confirm the exact status endpoint shape with
your backend teammate before starting — if it doesn't exist yet, coordinate
timing). Store agentId in state (hardcode it for now if init hasn't been
wired to a UI trigger). Poll both endpoints on an interval (e.g. every 15-30
seconds) so new posts appear without a page refresh.

Files to inspect: Feed component, Status component, and the actual API route
files Person 2 has built — read their real response shape, don't assume it
matches your mocks exactly.

Expected behavior: Dashboard shows real data from the database and updates
automatically as new posts/status changes land.

Technical constraints: Use native fetch or a lightweight hook — no heavy data
libraries needed for a hackathon. Handle the case where agentId isn't set yet.

Acceptance criteria: Dashboard reflects real DB state and updates within one
polling interval of a new post appearing.

Testing requirements: Manually insert a test row into posts and confirm it
appears in the UI within one poll cycle without a manual refresh.

What NOT to change: API route implementations — flag issues to your backend
teammate rather than fixing their code yourself unless asked.
```
*(append Standard Closing)*

---

**F6 — Loading, error, and empty states**

```
Role: Frontend engineer on a 3-person hackathon team, hardening the
dashboard.

Task: Add a loading state for initial fetch, an error state if the API call
fails (with a retry option), and an empty state for when posts is [] (should
read as "warming up," not "broken").

Files to inspect: Feed and Status components from F5.

Expected behavior: Dashboard never shows a blank white screen or an
unstyled error — every state is intentional and readable.

Technical constraints: Next.js/React, Tailwind, no new dependencies.

Acceptance criteria: Simulating a failed fetch, a slow fetch, and an empty
posts array each produce a clear, distinct UI state.

Testing requirements: Manually simulate each condition (e.g. temporarily
point fetch at a bad URL, delay the response, or return an empty array) and
confirm the UI responds correctly.

What NOT to change: Core feed/status rendering logic from F5.
```
*(append Standard Closing)*

---

**F7 — Demo polish**

```
Role: Frontend engineer on a 3-person hackathon team, final polish pass.

Task: Tighten visual hierarchy so the autonomy story is obvious at a glance —
status panel prominent, "next cycle in X" visibly ticking down if feasible,
rejected-count visible near published-count (so judges see editorial
judgment, not just output). Fix any spacing/contrast issues. Add the agent
name/persona description near the top.

Files to inspect: All dashboard components built so far.

Expected behavior: A judge landing on this page for the first time
understands within seconds that an AI is running autonomously, making
choices, and has rejected things along the way.

Technical constraints: No new dependencies unless truly necessary — this is
polish, not a rebuild.

Acceptance criteria: Rejected/published/discovered counts and next-cycle
timing are visually prominent, not buried.

Testing requirements: Manual review against the "10-second test" — can
someone unfamiliar with the project understand what's happening in 10
seconds of looking at the page?

What NOT to change: Underlying data fetching or component structure unless a
bug is found.
```
*(append Standard Closing)*

---

# PERSON 2 — Backend / Infrastructure

### Your job in one line
Own the fact that this thing keeps running. Everything else can have bugs; the loop dying silently is the one failure that ends the project.

### Task order
1. Next.js project setup + Postgres connection
2. DB schema + migrations
3. `/init` endpoint + start-once guard
4. `/feed` endpoint
5. Worker loop skeleton (timer, calls into Person 3's stub functions)
6. Restart/duplicate-loop guard + error handling/logging
7. `/status` endpoint (bonus, but cheap and high-value)
8. Deployment (always-on tier) + verify the loop survives a restart

### Dependencies
Agree on Person 3's pipeline function signatures in the first hour, even before they're implemented — you need something to call from the loop by hour 2-3, and stubs are fine to start.

### Definition of Done
`/init` and `/feed` exactly match the spec (unique IDs, ISO 8601 UTC, reverse-chron, persists across restarts). Worker survives a manual process restart without dying or double-publishing. Deployed on a host that doesn't sleep on idle.

### What you should NOT touch
Scoring thresholds, prompt content, changelog parsing logic. You own that the pipeline *runs reliably* — Person 3 owns what it *decides*.

---

**B1 — Project setup + Postgres connection**

```
Role: Backend/infrastructure engineer on a 3-person hackathon team.

Task: Set up (or confirm, if a teammate already scaffolded it) the Next.js
app with API routes enabled. Add a Postgres connection using a lightweight
client (pg or an ORM like Prisma/Drizzle — your call, but pick one now, don't
switch later). Store the connection string in an environment variable. Add a
simple health-check API route (GET /api/health) that confirms DB
connectivity.

Files to inspect: repository root — check if Next.js is already scaffolded
before creating a new project.

Expected behavior: Hitting /api/health returns a 200 with a confirmation the
DB connection works.

Technical constraints: Next.js API routes, Postgres via env-configured
connection string, no ORM/library switch after this point.

Acceptance criteria: /api/health returns success when DB is reachable and a
clear error when it isn't.

Testing requirements: Manual curl/browser hit to /api/health against a real
Postgres instance (local or managed).

What NOT to change: Frontend files if they already exist.
```
*(append Standard Closing)*

---

**B2 — DB schema + migrations**

```
Role: Backend/infrastructure engineer on a 3-person hackathon team.

Task: Create migrations for these five tables exactly as specified:
agents(id, persona_name, persona_domain, created_at)
posts(id, agent_id, text, rationale, sources, candidate_repo, candidate_tag, published_at)
rejected_candidates(id, agent_id, repo, tag, score, reason, evaluated_at)
memory(id, agent_id, repo, topic_summary, opinion_expressed, covered_at)
worker_state(agent_id, last_cycle_at, next_cycle_at, status)
Use appropriate types (uuid/serial for ids, timestamptz for all timestamps,
text/jsonb for sources). Add a migration script or use your ORM's migration
tooling — whichever you chose in B1.

Files to inspect: DB connection setup from B1.

Expected behavior: Running the migration creates all five tables correctly
in the connected Postgres instance.

Technical constraints: Must match the schema field names above exactly, since
Person 3's code will be written against these names.

Acceptance criteria: All five tables exist with correct columns and types
after running the migration; re-running it doesn't error or duplicate
tables.

Testing requirements: Run the migration against a real DB, then query each
table's schema to confirm columns/types match.

What NOT to change: Schema field names — if you think a name should change,
flag it to the team first, since Person 3's code depends on it.
```
*(append Standard Closing)*

---

**B3 — /init endpoint**

```
Role: Backend/infrastructure engineer on a 3-person hackathon team.

Task: Implement POST /api/agent/init. It accepts { persona: { name, domain }
}, inserts a row into agents, inserts a row into worker_state with status
'running' and last_cycle_at null, and returns { agentId }. Add a guard: if
init is called again for a persona/name that's already active, don't spin up
a second worker loop for it (the loop itself comes in B5 — for now, just make
init idempotent-safe at the DB level, e.g. don't allow duplicate 'running'
worker_state rows without an explicit reason).

Files to inspect: schema from B2, DB client from B1.

Expected behavior: POST /api/agent/init with a valid persona body returns
{ agentId } and creates the correct DB rows.

Technical constraints: Match the exact request/response shape from the
spec. Use the DB client/ORM already chosen.

Acceptance criteria: Valid POST returns a real agentId; agents and
worker_state rows are correctly populated; a malformed body returns a clear
4xx error.

Testing requirements: Manual POST via curl/Postman with valid and invalid
bodies; confirm DB rows via direct query.

What NOT to change: The request/response shape specified in the project
context — it's fixed by the hackathon spec.
```
*(append Standard Closing)*

---

**B4 — /feed endpoint**

```
Role: Backend/infrastructure engineer on a 3-person hackathon team.

Task: Implement GET /api/agent/feed?agentId=.... Query posts for that
agent_id, ordered by published_at descending, map each row to { id,
createdAt, text, rationale, sources } (createdAt = published_at in ISO 8601
UTC, sources parsed from however you stored it in B2). Return { posts: [] }
if there are none. Handle a missing/invalid agentId with a clear 4xx.

Files to inspect: schema from B2, /init from B3.

Expected behavior: GET with a valid agentId returns posts in the exact
required shape, newest first; with no posts, returns { posts: [] }; with a
bad agentId, returns a clear error rather than a 500.

Technical constraints: Timestamps must be valid ISO 8601 UTC strings. IDs
must be unique and stable across repeated calls (don't regenerate them per
request).

Acceptance criteria: Response shape matches the spec exactly; ordering is
correct; previously-returned posts never disappear on subsequent calls.

Testing requirements: Manually insert a few test rows with different
timestamps, hit the endpoint, confirm order and shape. Test with zero rows
too.

What NOT to change: Response field names — they're fixed by the spec.
```
*(append Standard Closing)*

---

**B5 — Worker loop skeleton**

```
Role: Backend/infrastructure engineer on a 3-person hackathon team.

Task: Build the background worker as an in-process interval loop that starts
when the server starts (or when /init first creates a 'running'
worker_state row — coordinate with your team on which trigger you're using).
Each tick should: check worker_state for agents with status 'running' whose
next_cycle_at has passed, and for each, call a pipeline function (stub it as
async function runCycle(agentId) {} for now — Person 3 will fill this in),
then update last_cycle_at/next_cycle_at in worker_state regardless of
success or failure. Wrap each cycle call in try/catch so one failure doesn't
kill the loop.

Files to inspect: worker_state schema from B2, /init from B3.

Expected behavior: Server logs show the loop ticking on schedule; runCycle
is called once per due agent per tick; a thrown error inside runCycle is
caught and logged without stopping future ticks.

Technical constraints: In-process interval (setInterval or equivalent loop),
not a serverless function, not an external cron service. Cycle interval
should be configurable via env var so it's easy to tune later.

Acceptance criteria: Loop runs continuously without crashing the server;
errors in one cycle don't prevent the next; worker_state timestamps update
correctly each tick.

Testing requirements: Run locally, force runCycle to throw, confirm the
server keeps running and the next tick still fires.

What NOT to change: Nothing yet inside runCycle's actual logic — that's
Person 3's.
```
*(append Standard Closing)*

---

**B6 — Restart guard + error handling/logging**

```
Role: Backend/infrastructure engineer on a 3-person hackathon team.

Task: Harden the worker loop from B5 against duplicate instances. On server
start, check worker_state before starting a new interval — if an agent
already shows status 'running' from a prior process, resume ticking for it
rather than treating it as fresh (don't create a second competing loop for
the same agent). Add structured logging (console.log with clear prefixes is
fine for a hackathon) around: cycle start, cycle success, cycle failure with
error detail, and DB write failures specifically (those should log loudly
since persistence failures are the highest-risk failure mode).

Files to inspect: worker loop from B5, worker_state schema from B2.

Expected behavior: Restarting the server (simulating a crash/redeploy) does
not create a duplicate loop for an already-running agent, and logs clearly
show what the worker is doing at each step.

Technical constraints: No new external logging service — console output is
fine, just make it structured and readable.

Acceptance criteria: Manually restarting the dev server mid-run does not
result in duplicate cycles or duplicate posts; logs clearly show cycle
lifecycle events.

Testing requirements: Start the server, let one cycle run, kill and restart
the process, confirm no duplicate work happens and logging is clear
throughout.

What NOT to change: The cycle/pipeline call itself — this task is about the
loop's lifecycle, not what happens inside a cycle.
```
*(append Standard Closing)*

---

**B7 — /status endpoint**

```
Role: Backend/infrastructure engineer on a 3-person hackathon team.

Task: Implement GET /api/agent/status?agentId=.... Return { lastCycleAt,
nextCycleAt, discovered, rejected, published } — lastCycleAt/nextCycleAt
from worker_state, published = count of posts for this agent, rejected =
count of rejected_candidates for this agent. "discovered" can be
rejected+published for now unless Person 3 tracks it separately — coordinate
with them.

Files to inspect: schema from B2, worker loop from B5/B6.

Expected behavior: Endpoint returns accurate live counts and timing that
match the actual DB state.

Technical constraints: Same response-shape discipline as /feed — coordinate
the exact field names with Person 1 before they build against it.

Acceptance criteria: Counts and timestamps returned match direct DB
queries.

Testing requirements: Manually insert rows into posts and rejected_candidates,
confirm the endpoint's counts update correctly.

What NOT to change: /init and /feed — this is additive only.
```
*(append Standard Closing)*

---

**B8 — Deployment**

```
Role: Backend/infrastructure engineer on a 3-person hackathon team.

Task: Deploy the full app (Next.js server + worker loop together) to
Railway or Render on an always-on tier — not a sleep-on-idle free tier, and
not Vercel (its serverless model can't host the persistent loop). Provision
a managed Postgres instance on the same platform or via Neon/Supabase, and
point the deployed app at it via env vars. After deploying, verify the
worker loop is actually still ticking by checking logs or /api/agent/status
several minutes apart without any manual requests in between.

Files to inspect: env var usage across the app (DB connection, any API
keys), package.json build/start scripts.

Expected behavior: The deployed app stays up and the worker keeps cycling
with zero requests from you — confirmed by watching /status advance on its
own over at least a 10-15 minute unattended window.

Technical constraints: Always-on tier required. Document the deployment URL
and env var list for the team.

Acceptance criteria: /status shows lastCycleAt/nextCycleAt advancing over
an unattended window with no manual API calls in between.

Testing requirements: Deploy, wait, poll /status twice several minutes apart
with no other calls in between, confirm the timestamps moved forward on
their own.

What NOT to change: Nothing code-wise — this is a deployment/config task.
```
*(append Standard Closing)*

---

# PERSON 3 — AI / Agent Engine

### Your job in one line
Own the difference between "generates text" and "exercises judgment." The reject path matters as much as the publish path.

### Task order
1. Persona spec module
2. GitHub discovery + normalization
3. Filter + scoring function
4. Reject logging integration
5. Memory check + write functions
6. LLM generation function
7. Fact-check/validation pass
8. Pipeline dry-run harness / testing

### Dependencies
Get the DB schema from Person 2 in the first hour — your functions write directly against `posts`, `rejected_candidates`, and `memory`. Agree on your function signatures with Person 2 early so they have something to call from the worker loop by hour 2-3.

### Definition of Done
Given a real GitHub candidate, the pipeline reliably produces either a logged reject-with-reason or a published post-with-rationale that only states facts present in the source changelog, in a consistent voice, across repeated runs.

### What you should NOT touch
API routes, migrations, deployment config, dashboard components. You own the content of each pipeline stage; Person 2 owns the plumbing around it.

---

**A1 — Persona spec module**

```
Role: AI/agent engineer on a 3-person hackathon team.

Task: Create a persona spec module (e.g. persona.ts) containing Patch's full
identity as structured, importable data: name, domain, mission, editorial
principles, writing style rules, standing opinions (breaking changes without
migration notes are a tax on users; commit cadence matters more than stars;
a good README is a feature not an afterthought), what it likes, what it
rejects. This will be injected into every future LLM prompt in this
pipeline, so make it detailed and concrete rather than a vague description.

Files to inspect: repository root/lib or wherever shared modules live.

Expected behavior: A single importable object/module other pipeline
functions can pull persona details from.

Technical constraints: Plain TS/JS module, no DB dependency — this is static
config.

Acceptance criteria: Persona module exports name, domain, mission,
principles, style rules, standing opinions, likes, and rejects as
structured fields (not one blob of prose).

Testing requirements: Import the module in a scratch script and log its
fields to confirm structure.

What NOT to change: Nothing else yet — this is a new, standalone file.
```
*(append Standard Closing)*

---

**A2 — GitHub discovery + normalization**

```
Role: AI/agent engineer on a 3-person hackathon team.

Task: Write a discover() function that queries the GitHub REST API for
recent releases across a curated list of AI/ML tooling repos (hardcode a
starter list of 10-20 relevant repos, or use a search over repos tagged with
an "ai"/"llm" topic — your call, pick whichever is more reliable). For each
release found, normalize it into: { repo, tag, changelog_text, published_at,
stars, recent_commit_activity, source_url }.

Files to inspect: none yet — this is a new module, but check env var
conventions if a GitHub token is needed for rate limits.

Expected behavior: Calling discover() returns an array of normalized
candidate objects from real, recent GitHub releases.

Technical constraints: Use a GitHub personal access token via env var to
raise rate limits (not strictly required for public data, but safer for a
48-hour run). No other API dependency.

Acceptance criteria: discover() returns real candidates with all normalized
fields populated correctly, called against the live GitHub API.

Testing requirements: Call discover() directly in a scratch script, log
results, confirm shape and that data is real/current.

What NOT to change: Nothing existing — new module.
```
*(append Standard Closing)*

---

**A3 — Filter + scoring function**

```
Role: AI/agent engineer on a 3-person hackathon team.

Task: Write a score() function taking a normalized candidate (from A2) and
returning a numeric score plus a breakdown. First apply cheap filter rules
that immediately disqualify a candidate (empty/very short changelog_text,
stars or recent_commit_activity below a minimum floor you define, or a
pre-release flag if the API provides one) — these get a rejection reason
without needing the full scoring formula. For candidates that pass filters,
compute a weighted score from: changelog substance (length/detail as a
proxy), presence of breaking-change language, domain relevance, and novelty
(you'll wire the "already covered recently" check against memory in A5 —
for now, accept a simple placeholder novelty input). Define and document
your reject/consider/publish thresholds.

Files to inspect: discover() output shape from A2.

Expected behavior: score() returns { score, breakdown, passed: boolean,
reason (if rejected) } for any candidate.

Technical constraints: Pure function, no DB or LLM calls inside score()
itself — keep it deterministic and testable.

Acceptance criteria: Given a batch of real candidates from A2, score()
correctly separates ones that should obviously fail (empty changelog) from
ones that should obviously pass (substantial, well-documented breaking
change), with sensible scores in between.

Testing requirements: Run score() against 10+ real candidates from A2, log
results, sanity-check that the ranking matches your own judgment of which
releases are actually worth covering.

What NOT to change: discover() from A2.
```
*(append Standard Closing)*

---

**A4 — Reject logging integration**

```
Role: AI/agent engineer on a 3-person hackathon team.

Task: Write a function that takes a rejected candidate (from score()'s
output) and writes it to the rejected_candidates table (repo, tag, score,
reason, evaluated_at). This needs the DB client — coordinate with Person 2
on how it's exported/imported if it isn't already shared.

Files to inspect: rejected_candidates schema, DB client setup (from Person
2's B1/B2 work).

Expected behavior: Every candidate that fails filtering or scoring gets a
row in rejected_candidates with a specific, readable reason (not just
"failed") — e.g. "changelog under 20 words" or "score 4.2 below threshold 6."

Technical constraints: Use the shared DB client, matching schema field
names exactly.

Acceptance criteria: Running the discover -> score -> reject-log sequence on
a real batch results in accurate, specific rows in rejected_candidates.

Testing requirements: Run the full sequence against real GitHub data, query
the table directly, confirm rows and reasons are correct.

What NOT to change: Table schema — flag to Person 2 if you need a field
that isn't there.
```
*(append Standard Closing)*

---

**A5 — Memory check + write**

```
Role: AI/agent engineer on a 3-person hackathon team.

Task: Write two functions. checkMemory(repo) queries the memory table for
recent rows on that repo (e.g. within the last N cycles/hours) and returns
whether it was recently covered plus any prior opinion_expressed, so
generation can avoid repeats and stay consistent. writeMemory(agentId, repo,
topicSummary, opinionExpressed) inserts a row after a post is published.
Wire checkMemory's "already covered" result into A3's scoring as the real
novelty signal (replacing the placeholder).

Files to inspect: memory schema, score() from A3.

Expected behavior: A repo covered in the last cycle gets down-weighted or
filtered on a later cycle; opinions expressed previously are retrievable for
the generation step.

Technical constraints: Shared DB client, matching schema exactly.

Acceptance criteria: Simulating two cycles that both surface the same repo
results in the second one being correctly flagged as recently covered.

Testing requirements: Manually insert a memory row, run checkMemory against
that repo, confirm it's correctly detected as recent.

What NOT to change: score()'s filter/threshold logic beyond wiring in the
novelty input.
```
*(append Standard Closing)*

---

**A6 — LLM generation function**

```
Role: AI/agent engineer on a 3-person hackathon team.

Task: Write a generate() function taking a winning candidate, the persona
spec (A1), and memory context (A5) as input, and calling the Claude API to
produce { text, rationale, sources }. The prompt must: instruct the model to
write only in Patch's voice/principles, reference only facts present in the
candidate's changelog_text (no invented details), explicitly explain why
this topic was chosen now and why it beat other candidates if relevant
context is available, and list source_url as the source. Rationale and post
text should be separate outputs, not blended.

Files to inspect: persona.ts from A1, candidate shape from A2, memory
context shape from A5.

Expected behavior: generate() returns a draft post + rationale + sources
that reads in a consistent, specific, non-generic voice for a real
candidate.

Technical constraints: Claude API, structured output (ask the model to
return clearly delimited or JSON fields for text vs rationale vs sources so
you can parse reliably).

Acceptance criteria: Given 3-5 different real candidates, generated posts
are voice-consistent with each other and specific to their actual
changelog content (not interchangeable boilerplate).

Testing requirements: Run generate() against several real candidates, read
the output yourself, confirm it doesn't sound generic and doesn't
contradict the persona spec.

What NOT to change: persona.ts — if the voice needs adjusting, edit it
there, not by patching prompt text ad hoc elsewhere.
```
*(append Standard Closing)*

---

**A7 — Fact-check / validation pass**

```
Role: AI/agent engineer on a 3-person hackathon team.

Task: Write a validate() function that checks a generated draft (from A6)
against its source candidate — specifically, that the repo name and version
tag mentioned in the text match the candidate, and that no obviously
fabricated claim appears (a lightweight approach is fine: a second, smaller
Claude call asking "does this draft only state facts present in this
source text, yes/no plus explanation" is acceptable for a hackathon). If
validation fails, don't publish — log it and skip that candidate for this
cycle rather than retrying indefinitely (cap at one retry of generate()
before giving up).

Files to inspect: generate() output from A6.

Expected behavior: A draft that hallucinates a detail not in the source
changelog gets caught and discarded rather than published.

Technical constraints: Keep this cheap — one extra LLM call max per
candidate, with a hard retry cap of 1.

Acceptance criteria: Deliberately feeding validate() a draft with an
invented detail correctly flags it; a faithful draft passes.

Testing requirements: Test with both a clean draft and a manually
fabricated one, confirm validate() distinguishes them correctly.

What NOT to change: generate() itself beyond adding the retry-on-fail path.
```
*(append Standard Closing)*

---

**A8 — Pipeline dry-run harness**

```
Role: AI/agent engineer on a 3-person hackathon team.

Task: Write a single runCycle(agentId) function that chains everything
built so far: discover -> normalize (already inside discover) -> for each
candidate: score -> if rejected, log reject; if it passes, checkMemory ->
generate -> validate -> if valid, write to posts + writeMemory; if invalid,
log and move on. This is the exact function Person 2's worker loop (B5)
calls each tick — confirm the signature matches what they're expecting.
Also build a small standalone script to run this function directly (outside
the worker loop) for testing.

Files to inspect: all previous A1-A7 modules, B5's expected function
signature from Person 2 (coordinate directly with them).

Expected behavior: Running runCycle(agentId) once, manually, produces either
new rows in rejected_candidates or a new row in posts (plus memory), with
no manual intervention beyond calling the function.

Technical constraints: Wrap the whole thing in try/catch — if this function
throws, the worker loop must survive, so don't let an unhandled error
escape.

Acceptance criteria: Running the standalone script end-to-end against real
GitHub data produces correct, sensible DB writes matching everything defined
in A1-A7.

Testing requirements: Run the full cycle several times in a row, confirm no
duplicate publishing of the same release, confirm the reject rate looks
reasonable (not rejecting everything, not publishing everything).

What NOT to change: Nothing beyond wiring — if a stage's logic seems wrong
at this point, fix it in its own module (A2-A7), not by patching around it
here.
```
*(append Standard Closing)*

---

## Quick reference: session checklist for each teammate

1. Open your coding agent, start a new session.
2. Paste **Shared Project Context**.
3. Paste your first numbered prompt + **Standard Closing**.
4. Review output against that prompt's Acceptance Criteria before moving on.
5. Paste the next prompt + **Standard Closing** in the same session.
6. Repeat through your list.
7. If the agent says it needs an architectural change beyond what's listed, stop and sync with the team before letting it proceed.
