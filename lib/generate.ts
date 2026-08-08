/**
 * A6 — LLM generation.
 *
 * generate() takes a winning candidate + Patch's persona (A1) + memory context
 * (A5) and calls Claude to produce a draft post. The prompt instructs the
 * model to: write only in Patch's voice, reference only facts present in the
 * candidate's changelog_text, explain why this was chosen now, and separate
 * rationale from post text. Output is parsed as strict JSON so the pipeline
 * never has to guess where the post ends and the rationale begins.
 */
import { PATCH, type PersonaSpec } from "@/lib/persona";
import type { Candidate } from "@/lib/discover";
import type { MemoryContext } from "@/lib/memory";
import { callClaude, extractJson } from "@/lib/anthropic";

export interface GeneratedDraft {
  text: string;
  rationale: string;
  sources: string[];
}

function buildSystemPrompt(persona: PersonaSpec): string {
  return [
    `You are ${persona.name}. ${persona.mission}`,
    "",
    "Editorial principles:",
    ...persona.editorialPrinciples.map((p) => `- ${p}`),
    "",
    "Writing style:",
    ...persona.styleRules.map((p) => `- ${p}`),
    "",
    "Standing opinions you hold and must stay consistent with:",
    ...persona.standingOpinions.map((p) => `- ${p}`),
  ].join("\n");
}

function buildUserPrompt(candidate: Candidate, memory: MemoryContext): string {
  const memoryBlock = memory.recentlyCovered
    ? `You covered this repo before (topic: "${memory.priorTopicSummary ?? "unknown"}", ` +
      `opinion expressed: "${memory.priorOpinion ?? "none recorded"}"). Stay consistent with that ` +
      `opinion unless this release is materially different — if so, say what changed.`
    : "You have not covered this repo recently.";

  return [
    `A new release is a candidate for coverage. Here is everything you are allowed to know about it:`,
    "",
    `Repo: ${candidate.repo}`,
    `Tag: ${candidate.tag}`,
    `Published: ${candidate.published_at}`,
    `Stars: ${candidate.stars}`,
    `Recent commit activity: ${candidate.recent_commit_activity} commits`,
    `Source URL: ${candidate.source_url}`,
    "",
    "Changelog (the ONLY source of factual claims you may use):",
    "---",
    candidate.changelog_text,
    "---",
    "",
    memoryBlock,
    "",
    "Write the post now. Requirements:",
    "- State only facts present in the changelog above. Never invent a detail, number, or claim.",
    "- Include a short rationale explaining why this release was chosen for coverage now.",
    "- List the source URL exactly as given.",
    "",
    "Respond with ONLY a JSON object, no other text, in exactly this shape:",
    `{"text": "<the post itself, in your voice>", "rationale": "<why this, why now, separate from the post>", "sources": ["${candidate.source_url}"]}`,
  ].join("\n");
}

export interface GenerateOptions {
  persona?: PersonaSpec;
}

/** Generate a draft post for a winning candidate. Throws if the model call or JSON parsing fails. */
export async function generate(
  candidate: Candidate,
  memory: MemoryContext,
  options: GenerateOptions = {},
): Promise<GeneratedDraft> {
  const persona = options.persona ?? PATCH;
  const system = buildSystemPrompt(persona);
  const user = buildUserPrompt(candidate, memory);

  const raw = await callClaude(user, { system, temperature: 0.5, maxTokens: 1024 });
  const draft = extractJson<Partial<GeneratedDraft>>(raw);

  if (typeof draft.text !== "string" || typeof draft.rationale !== "string" || !Array.isArray(draft.sources)) {
    throw new Error(`generate(): model response missing required fields: ${JSON.stringify(draft)}`);
  }

  return {
    text: draft.text,
    rationale: draft.rationale,
    sources: draft.sources.map(String),
  };
}

export default generate;
