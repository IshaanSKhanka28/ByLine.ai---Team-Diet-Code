/**
 * Minimal Google Gemini (generateContent) API client — used by lib/generate.ts
 * and lib/validate.ts (A6/A7). Plain fetch, no SDK dependency.
 *
 * NOTE: The hackathon's Shared Project Context spec named "Claude API" for
 * generation. This project switched to Gemini because no Anthropic key was
 * available during the hackathon window — flag this to the team; it's a
 * stack deviation from the written spec, made deliberately by Person 3.
 */
const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

export interface GeminiMessageOptions {
  model?: string;
  system?: string;
  maxTokens?: number;
  temperature?: number;
}

const DEFAULT_MODEL = process.env.GEMINI_MODEL ?? "gemini-2.5-flash";

/** Send a single-turn message to Gemini and return the concatenated text response. */
export async function callGemini(userMessage: string, options: GeminiMessageOptions = {}): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set. Add it to .env.local.");
  }

  const model = options.model ?? DEFAULT_MODEL;
  const res = await fetch(`${GEMINI_API_BASE}/${model}:generateContent?key=${apiKey}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: userMessage }] }],
      ...(options.system ? { systemInstruction: { parts: [{ text: options.system }] } } : {}),
      generationConfig: {
        temperature: options.temperature ?? 0.4,
        maxOutputTokens: options.maxTokens ?? 2048,
        // 2.5 models "think" before answering by default, and that thinking
        // consumes maxOutputTokens budget before the visible response even
        // starts — silently truncating structured JSON output. These calls
        // don't need reasoning, just formatted output, so disable it.
        thinkingConfig: { thinkingBudget: 0 },
      },
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Gemini API returned ${res.status}: ${body.slice(0, 500)}`);
  }

  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
  };
  const candidate = data.candidates?.[0];
  if (!candidate) {
    throw new Error(`Gemini API returned no candidates: ${JSON.stringify(data).slice(0, 500)}`);
  }
  const text = (candidate.content?.parts ?? [])
    .map((p) => p.text ?? "")
    .join("\n")
    .trim();
  if (!text) {
    throw new Error(
      `Gemini API returned an empty response (finishReason=${candidate.finishReason ?? "unknown"})`,
    );
  }
  return text;
}

/** Extract the first {...} JSON object from a model response, tolerating stray prose or code fences. */
export function extractJson<T>(text: string): T {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end < start) {
    throw new Error(
      `No JSON object found in model response (len=${text.length}, possibly truncated by maxOutputTokens): ` +
        `head="${text.slice(0, 150)}" tail="${text.slice(-150)}"`,
    );
  }
  return JSON.parse(candidate.slice(start, end + 1)) as T;
}
