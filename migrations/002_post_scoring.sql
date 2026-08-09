-- 002_post_scoring: persist the score, score breakdown, and validation
-- attempt count for each published post. These were always computed by the
-- pipeline (A3 score, A7 validate) but never stored — this makes that
-- editorial reasoning visible on the dashboard instead of discarding it
-- the moment a post is published. Nullable: existing posts published before
-- this migration won't have it, and the dashboard handles that gracefully.

ALTER TABLE posts
  ADD COLUMN IF NOT EXISTS score double precision,
  ADD COLUMN IF NOT EXISTS score_breakdown jsonb,
  ADD COLUMN IF NOT EXISTS validation_attempts integer,
  ADD COLUMN IF NOT EXISTS validator_model text;
