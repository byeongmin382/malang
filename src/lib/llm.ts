/** Default hosted Gemma 3 for Phase 1 — closest to PRD on-device candidates (1B/4B). */
export const DEFAULT_LLM = {
  /** OpenRouter OpenAI-compatible base URL */
  baseUrl: "https://openrouter.ai/api/v1",
  /** Gemma 3 4B instruction-tuned (PRD lists Gemma 3 4B for eventual on-device) */
  model: "google/gemma-3-4b-it",
} as const;

export type KeySource = "openrouter" | "openai" | null;

/** Dynamic lookup so Next/build does not inline missing secrets as empty. */
function readEnv(name: string): string {
  const value = process.env[name];
  return typeof value === "string" ? value.trim() : "";
}

export function resolveLlmConfig() {
  // Prefer OpenRouter — that's the Phase 1 default host + the secret users set.
  const openRouterKey = readEnv("OPENROUTER_API_KEY");
  const openAiKey = readEnv("OPENAI_API_KEY");

  const apiKey = openRouterKey || openAiKey;
  const keySource: KeySource = openRouterKey
    ? "openrouter"
    : openAiKey
      ? "openai"
      : null;

  const baseUrl = (
    readEnv("OPENAI_BASE_URL") || DEFAULT_LLM.baseUrl
  ).replace(/\/$/, "");

  const model = readEnv("OPENAI_MODEL") || DEFAULT_LLM.model;

  return { apiKey, baseUrl, model, keySource };
}
