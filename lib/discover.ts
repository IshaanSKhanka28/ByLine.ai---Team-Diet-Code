/**
 * A2 — GitHub discovery + normalization.
 *
 * discover() queries the GitHub REST API for recent releases across a curated
 * list of AI/ML tooling repos and normalizes each release into a single
 * internal Candidate shape that the rest of the pipeline (A3 score, A6
 * generate, ...) consumes. This module does the DISCOVER + COLLECT + NORMALIZE
 * stages; it makes no editorial decisions and touches no database.
 *
 * Auth: set GITHUB_TOKEN in the environment to raise the rate limit from
 * 60 req/hr (unauthenticated) to 5000 req/hr. Public data works without it,
 * but a 48-hour autonomous run will exhaust the anonymous quota quickly.
 */

/** One normalized release candidate — the internal shape the pipeline uses. */
export interface Candidate {
  /** "owner/name", e.g. "vllm-project/vllm". */
  repo: string;
  /** Release tag, e.g. "v0.6.3". */
  tag: string;
  /** The release body / changelog text (may be empty; A3 filters those out). */
  changelog_text: string;
  /** Release publish time as an ISO 8601 UTC string. */
  published_at: string;
  /** Repository star count at discovery time. */
  stars: number;
  /** Number of commits to the default branch in the recent window (capped at 100). */
  recent_commit_activity: number;
  /** Canonical URL to the release on GitHub — used as the post's source. */
  source_url: string;
  /** GitHub's prerelease flag. Carried through so A3 can filter pre-releases. */
  prerelease: boolean;
}

export interface DiscoverOptions {
  /** Override the curated repo list ("owner/name" strings). */
  repos?: string[];
  /** How many of the most-recent releases to pull per repo. Default 3. */
  releasesPerRepo?: number;
  /** Only keep releases published within this many days. Default 120. */
  sinceDays?: number;
  /** Window (days) used to count recent commit activity. Default 30. */
  commitWindowDays?: number;
  /** Explicit token; falls back to process.env.GITHUB_TOKEN. */
  token?: string;
}

/**
 * Curated starter list of actively-developed AI/ML developer tooling repos.
 * Chosen for reliable, frequent, real releases. Extend freely — discover()
 * degrades gracefully if any single repo 404s or has no releases.
 */
export const DEFAULT_REPOS: string[] = [
  "langchain-ai/langchain",
  "huggingface/transformers",
  "vllm-project/vllm",
  "ollama/ollama",
  "ggml-org/llama.cpp",
  "run-llama/llama_index",
  "openai/openai-python",
  "anthropics/anthropic-sdk-python",
  "unslothai/unsloth",
  "microsoft/autogen",
  "crewAIInc/crewAI",
  "BerriAI/litellm",
  "chroma-core/chroma",
  "huggingface/diffusers",
  "sgl-project/sglang",
  "ggml-org/whisper.cpp",
];

const GITHUB_API = "https://api.github.com";

/** Minimal shape of the fields we read off a GitHub release object. */
interface GitHubRelease {
  tag_name: string;
  body: string | null;
  published_at: string | null;
  created_at: string;
  html_url: string;
  prerelease: boolean;
  draft: boolean;
}

function buildHeaders(token?: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "patch-release-watcher",
  };
  const t = token ?? process.env.GITHUB_TOKEN;
  if (t) headers.Authorization = `Bearer ${t}`;
  return headers;
}

/** Thin GitHub GET helper. Returns null on 404, throws on other errors. */
async function githubGet<T>(path: string, token?: string): Promise<T | null> {
  const res = await fetch(`${GITHUB_API}${path}`, { headers: buildHeaders(token) });

  if (res.status === 404) return null;

  if (res.status === 403 || res.status === 429) {
    const remaining = res.headers.get("x-ratelimit-remaining");
    if (remaining === "0") {
      const reset = res.headers.get("x-ratelimit-reset");
      throw new Error(
        `GitHub rate limit exhausted (resets at ${
          reset ? new Date(Number(reset) * 1000).toISOString() : "unknown"
        }). Set GITHUB_TOKEN to raise the limit.`,
      );
    }
    throw new Error(`GitHub returned ${res.status} for ${path}`);
  }

  if (!res.ok) throw new Error(`GitHub returned ${res.status} for ${path}`);

  return (await res.json()) as T;
}

/** Star count for a repo (0 if the repo can't be read). */
async function getStars(repo: string, token?: string): Promise<number> {
  const data = await githubGet<{ stargazers_count: number }>(`/repos/${repo}`, token);
  return data?.stargazers_count ?? 0;
}

/** Count commits to the default branch within the recent window (capped at 100). */
async function getRecentCommitActivity(
  repo: string,
  windowDays: number,
  token?: string,
): Promise<number> {
  const since = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000).toISOString();
  try {
    const commits = await githubGet<unknown[]>(
      `/repos/${repo}/commits?since=${encodeURIComponent(since)}&per_page=100`,
      token,
    );
    return Array.isArray(commits) ? commits.length : 0;
  } catch {
    // Commit activity is a nice-to-have signal; never let it fail discovery.
    return 0;
  }
}

/** Most-recent published (non-draft) releases for a repo. */
async function getRecentReleases(
  repo: string,
  perRepo: number,
  token?: string,
): Promise<GitHubRelease[]> {
  const releases = await githubGet<GitHubRelease[]>(
    `/repos/${repo}/releases?per_page=${Math.max(perRepo, 5)}`,
    token,
  );
  if (!releases || releases.length === 0) return [];
  return releases.filter((r) => !r.draft && r.published_at).slice(0, perRepo);
}

/** Run an array of async tasks with a bounded concurrency pool. */
async function pool<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = [];
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      results[idx] = await fn(items[idx]);
    }
  });
  await Promise.all(workers);
  return results;
}

/**
 * Discover recent releases across the curated repo list and return them as
 * normalized Candidate objects, newest first. Repos that 404, error, or have
 * no qualifying releases are skipped rather than failing the whole run.
 */
export async function discover(options: DiscoverOptions = {}): Promise<Candidate[]> {
  const repos = options.repos ?? DEFAULT_REPOS;
  const releasesPerRepo = options.releasesPerRepo ?? 3;
  const sinceDays = options.sinceDays ?? 120;
  const commitWindowDays = options.commitWindowDays ?? 30;
  const token = options.token ?? process.env.GITHUB_TOKEN;

  if (!token) {
    console.warn(
      "[discover] No GITHUB_TOKEN set — using the 60 req/hr anonymous limit. " +
        "Set GITHUB_TOKEN for the real run.",
    );
  }

  const cutoff = Date.now() - sinceDays * 24 * 60 * 60 * 1000;

  const perRepo = await pool(repos, 4, async (repo): Promise<Candidate[]> => {
    try {
      const releases = await getRecentReleases(repo, releasesPerRepo, token);
      const recent = releases.filter(
        (r) => r.published_at && new Date(r.published_at).getTime() >= cutoff,
      );
      if (recent.length === 0) return [];

      // Star + commit activity are per-repo, so fetch them once and reuse.
      const [stars, recent_commit_activity] = await Promise.all([
        getStars(repo, token),
        getRecentCommitActivity(repo, commitWindowDays, token),
      ]);

      return recent.map((r) => ({
        repo,
        tag: r.tag_name,
        changelog_text: r.body ?? "",
        published_at: new Date(r.published_at as string).toISOString(),
        stars,
        recent_commit_activity,
        source_url: r.html_url,
        prerelease: r.prerelease,
      }));
    } catch (err) {
      console.warn(`[discover] Skipping ${repo}: ${(err as Error).message}`);
      return [];
    }
  });

  const candidates = perRepo.flat();
  candidates.sort(
    (a, b) => new Date(b.published_at).getTime() - new Date(a.published_at).getTime(),
  );
  return candidates;
}

export default discover;
