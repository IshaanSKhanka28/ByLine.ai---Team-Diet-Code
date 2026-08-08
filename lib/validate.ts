/**
 * A7 — Fact-check / validation pass.
 *
 * validate() checks a generated draft against its source candidate: the repo
 * name and tag mentioned in the text must match, and a second, cheap Claude
 * call checks that no claim in the draft goes beyond what the changelog
 * actually says. A draft that fails is never published — the caller (A8)
 * discards it, logs it, and is allowed exactly one retry of generate() before
 * giving up on that candidate for this cycle.
 */
import type { Candidate } from "@/lib/discover";
import type { GeneratedDraft } from "@/lib/generate";
import { callClaude, extractJson } from "@/lib/anthropic";

export interface ValidationResult {
  valid: boolean;
  explanation: string;
}

/** Cheap structural check before spending an LLM call: does the draft even name the right repo/tag? */
function mentionsSubject(draft: GeneratedDraft, candidate: Candidate): boolean {
  const haystack = draft.text.toLowerCase();
  const repoName = candidate.repo.split("/")[1]?.toLowerCase() ?? candidate.repo.toLowerCase();
  return haystack.includes(repoName) || haystack.includes(candidate.tag.toLowerCase());
}

function buildFactCheckPrompt(draft: GeneratedDraft, candidate: Candidate): string {
  return [
    "You are a strict fact-checker. Below is a SOURCE changelog and a DRAFT post",
    "that is supposed to be based only on that source.",
    "",
    "SOURCE (repo, tag, changelog):",
    "---",
    `${candidate.repo} ${candidate.tag}`,
    candidate.changelog_text,
    "---",
    "",
    "DRAFT:",
    "---",
    draft.text,
    "---",
    "",
    "Does the DRAFT state only facts that are actually present in SOURCE? Minor",
    "rephrasing and reasonable summarization are fine. A claim, number, feature,",
    "or detail that does NOT appear in SOURCE (even implicitly) is a failure.",
    "",
    "Respond with ONLY a JSON object, no other text, in exactly this shape:",
    '{"valid": true|false, "explanation": "<one or two sentences, cite the specific unsupported claim if invalid>"}',
  ].join("\n");
}

/** Validate a draft against its source. Throws only on a broken model call — a failed fact-check returns { valid: false }, it never throws. */
export async function validate(draft: GeneratedDraft, candidate: Candidate): Promise<ValidationResult> {
  if (!mentionsSubject(draft, candidate)) {
    return {
      valid: false,
      explanation: `Draft does not appear to mention ${candidate.repo} or tag ${candidate.tag}.`,
    };
  }

  const prompt = buildFactCheckPrompt(draft, candidate);
  const raw = await callClaude(prompt, { temperature: 0, maxTokens: 300 });
  const result = extractJson<Partial<ValidationResult>>(raw);

  if (typeof result.valid !== "boolean") {
    throw new Error(`validate(): model response missing "valid" boolean: ${JSON.stringify(result)}`);
  }

  return { valid: result.valid, explanation: result.explanation ?? "" };
}

export default validate;
