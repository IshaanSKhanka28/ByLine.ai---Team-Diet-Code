/**
 * A3 — Filter + scoring.
 *
 * score() takes a normalized Candidate (from lib/discover.ts) and returns a
 * deterministic, explainable verdict. Two phases:
 *
 *  1. Cheap filters — hard disqualifiers that need no scoring math. A rejected
 *     candidate here gets a specific reason, not a generic "failed".
 *  2. Weighted scoring — for candidates that survive the filters, a 0-10 score
 *     built from changelog substance, breaking-change signal, domain
 *     relevance, and novelty.
 *
 * Pure function: no DB, no LLM, no network. Deterministic given the same
 * inputs, so it's directly testable against real discover() output.
 */
import type { Candidate } from "@/lib/discover";

export interface ScoreBreakdown {
  changelogSubstance: number; // 0-4
  breakingChangeSignal: number; // 0-2
  domainRelevance: number; // 0-2
  novelty: number; // 0-2
}

export interface ScoreResult {
  score: number; // sum of breakdown, 0-10
  breakdown: ScoreBreakdown;
  passed: boolean;
  reason?: string; // present when passed === false
}

export interface ScoreOptions {
  /** Was this repo already covered recently? Defaults to false (unknown/no).
   *  A8 wires the real answer in from lib/memory.ts's checkMemory(). */
  recentlyCovered?: boolean;
  /** Minimum stars to survive the low-activity filter. */
  minStars?: number;
  /** Minimum commits in discover()'s commit window to survive the filter. */
  minRecentCommits?: number;
  /** Minimum changelog length (chars) to survive the empty-changelog filter. */
  minChangelogChars?: number;
  /** Score at/above this passes to the publish stage. Below it, reject. */
  passThreshold?: number;
}

const DEFAULTS: Required<ScoreOptions> = {
  recentlyCovered: false,
  minStars: 50,
  minRecentCommits: 1,
  minChangelogChars: 120, // roughly the "20 words" floor from the spec
  passThreshold: 5,
};

const BREAKING_CHANGE_RE =
  /\bbreaking[\s-]?change|BREAKING CHANGE|backwards?[\s-]?incompatible|migration guide|upgrade guide/i;

/** Hard-disqualify checks. Returns a reason string, or null if none apply. */
function filterReason(c: Candidate, opts: Required<ScoreOptions>): string | null {
  if (c.prerelease) {
    return "pre-release (alpha/beta/rc)";
  }
  const changelogLen = c.changelog_text.trim().length;
  if (changelogLen < opts.minChangelogChars) {
    return `changelog too short (${changelogLen} chars, need ${opts.minChangelogChars}+)`;
  }
  if (c.stars < opts.minStars) {
    return `stars below floor (${c.stars} < ${opts.minStars})`;
  }
  if (c.recent_commit_activity < opts.minRecentCommits) {
    return `low-activity repo (${c.recent_commit_activity} recent commits < ${opts.minRecentCommits})`;
  }
  return null;
}

/** Changelog substance: length/detail as a proxy, capped so a wall of text can't dominate. */
function scoreChangelogSubstance(c: Candidate): number {
  const len = c.changelog_text.trim().length;
  // 0 at ~0 chars, ~2 at 500 chars, capped 4 at 2000+ chars.
  return Math.min(4, (len / 2000) * 4);
}

function scoreBreakingChange(c: Candidate): number {
  return BREAKING_CHANGE_RE.test(c.changelog_text) ? 2 : 0;
}

/** All candidates come from a curated AI/ML tooling list, so relevance starts
 *  high; a couple of on-topic keywords nudge it to the max. */
function scoreDomainRelevance(c: Candidate): number {
  const RELEVANT_RE = /\b(model|llm|inference|token|agent|embedding|gpu|cuda|fine-?tun)/i;
  const base = 1.5;
  return RELEVANT_RE.test(c.changelog_text) ? 2 : base;
}

function scoreNovelty(recentlyCovered: boolean): number {
  return recentlyCovered ? 0 : 2;
}

export function score(candidate: Candidate, options: ScoreOptions = {}): ScoreResult {
  const opts = { ...DEFAULTS, ...options };

  const reason = filterReason(candidate, opts);
  if (reason) {
    return {
      score: 0,
      breakdown: { changelogSubstance: 0, breakingChangeSignal: 0, domainRelevance: 0, novelty: 0 },
      passed: false,
      reason,
    };
  }

  const breakdown: ScoreBreakdown = {
    changelogSubstance: round1(scoreChangelogSubstance(candidate)),
    breakingChangeSignal: scoreBreakingChange(candidate),
    domainRelevance: round1(scoreDomainRelevance(candidate)),
    novelty: scoreNovelty(opts.recentlyCovered),
  };
  const total = round1(
    breakdown.changelogSubstance +
      breakdown.breakingChangeSignal +
      breakdown.domainRelevance +
      breakdown.novelty,
  );

  const passed = total >= opts.passThreshold;
  return {
    score: total,
    breakdown,
    passed,
    reason: passed
      ? undefined
      : `score ${total} below threshold ${opts.passThreshold}${
          opts.recentlyCovered ? " (recently covered — novelty penalized)" : ""
        }`,
  };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export default score;
