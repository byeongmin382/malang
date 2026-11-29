/** Default hosted Gemma 3 for Phase 1 — closest to PRD on-device candidates (1B/4B). */
export const DEFAULT_LLM = {
  /** OpenRouter OpenAI-compatible base URL */
  baseUrl: "https://openrouter.ai/api/v1",
  /** Gemma 3 4B instruction-tuned (PRD lists Gemma 3 4B for eventual on-device) */
  model: "google/gemma-3-4b-it",
} as const;

export function resolveLlmConfig() {
  const apiKey =
    process.env.OPENAI_API_KEY?.trim() ||
    process.env.OPENROUTER_API_KEY?.trim() ||
    "";

  const baseUrl = (
    process.env.OPENAI_BASE_URL?.trim() || DEFAULT_LLM.baseUrl
  ).replace(/\/$/, "");

  const model = process.env.OPENAI_MODEL?.trim() || DEFAULT_LLM.model;

  return { apiKey, baseUrl, model };
}
