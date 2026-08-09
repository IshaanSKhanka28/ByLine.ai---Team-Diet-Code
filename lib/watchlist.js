/**
 * The curated list of AI/ML tooling repos Patch watches. Plain data, no
 * server-only imports, so it's safe to import from both lib/discover.ts
 * (the real discovery loop) and client components (the dashboard's
 * watchlist display) without risking server code in the client bundle.
 */
export const WATCHLIST = [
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

export default WATCHLIST;
