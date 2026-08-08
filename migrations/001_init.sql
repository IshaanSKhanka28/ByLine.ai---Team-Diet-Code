-- 001_init: core schema for the Autonomous AI Creator ("Patch").
-- Field names here are the contract Person 3's pipeline code writes against —
-- do not rename columns without syncing the whole team.

-- agents: one row per initialized persona.
CREATE TABLE IF NOT EXISTS agents (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  persona_name   text NOT NULL,
  persona_domain text NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now()
);

-- posts: everything Patch has published. Reverse-chron feed source.
CREATE TABLE IF NOT EXISTS posts (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id       uuid NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  text           text NOT NULL,
  rationale      text,
  sources        jsonb NOT NULL DEFAULT '[]'::jsonb,
  candidate_repo text,
  candidate_tag  text,
  published_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS posts_agent_published_idx
  ON posts (agent_id, published_at DESC);

-- rejected_candidates: the editorial "no" pile, with a specific reason each.
CREATE TABLE IF NOT EXISTS rejected_candidates (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id     uuid NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  repo         text NOT NULL,
  tag          text,
  score        double precision,
  reason       text NOT NULL,
  evaluated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS rejected_agent_idx
  ON rejected_candidates (agent_id, evaluated_at DESC);

-- memory: what Patch has covered and the opinions it expressed, for consistency
-- and novelty checks on later cycles.
CREATE TABLE IF NOT EXISTS memory (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id          uuid NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  repo              text NOT NULL,
  topic_summary     text,
  opinion_expressed text,
  covered_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS memory_agent_repo_idx
  ON memory (agent_id, repo, covered_at DESC);

-- worker_state: the loop's per-agent scheduling + liveness. One row per agent.
CREATE TABLE IF NOT EXISTS worker_state (
  agent_id      uuid PRIMARY KEY REFERENCES agents(id) ON DELETE CASCADE,
  last_cycle_at timestamptz,
  next_cycle_at timestamptz,
  status        text NOT NULL DEFAULT 'running'
);
CREATE INDEX IF NOT EXISTS worker_state_status_idx
  ON worker_state (status, next_cycle_at);
