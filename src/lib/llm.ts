/** Default hosted Gemma for Phase 1. */
export const DEFAULT_LLM = {
  /** OpenRouter OpenAI-compatible base URL */
  baseUrl: "https://openrouter.ai/api/v1",
  /** Gemma 3 4B (closest phone-sized Gemma hosted on OpenRouter) */
  model: "google/gemma-3-4b-it",
} as const;

export type ModelOptionId =
  | "env"
  | "google/gemma-3-4b-it"
  | "google/gemma-4-26b-a4b-it:free"
  | "google/gemma-4-26b-a4b-it";

export type ModelOption = {
  id: ModelOptionId;
  label: string;
  tag: string;
};

/**
 * Models selectable from the playground UI.
 * Note: Gemma 4 E2B (target on-device model) is not hosted on OpenRouter yet —
 * run it locally via Ollama / llama.cpp with OPENAI_BASE_URL + OPENAI_MODEL
 * and pick "Env / Local" here.
 */
export const MODEL_OPTIONS: ModelOption[] = [
  {
    id: "google/gemma-3-4b-it",
    label: "Gemma 3 4B",
    tag: "On-device size",
  },
  {
    id: "google/gemma-4-26b-a4b-it:free",
    label: "Gemma 4 26B A4B",
    tag: "Free · ceiling",
  },
  {
    id: "google/gemma-4-26b-a4b-it",
    label: "Gemma 4 26B A4B",
    tag: "Paid · no 429",
  },
  {
    id: "env",
    label: "Env / Local",
    tag: "OPENAI_MODEL",
  },
];

const SELECTABLE_MODEL_IDS = new Set<string>(
  MODEL_OPTIONS.filter((m) => m.id !== "env").map((m) => m.id),
);

export type KeySource = "openrouter" | "openai" | "local" | null;

/** Dynamic lookup so Next/build does not inline missing secrets as empty. */
function readEnv(name: string): string {
  const value = process.env[name];
  return typeof value === "string" ? value.trim() : "";
}

function isLocalBaseUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.hostname === "localhost" ||
      parsed.hostname === "127.0.0.1" ||
      parsed.hostname === "::1"
    );
  } catch {
    return false;
  }
}

export function resolveRequestedModel(
  requested: unknown,
  envModel: string,
): string {
  if (typeof requested !== "string") return envModel;
  const trimmed = requested.trim();
  if (!trimmed || trimmed === "env") return envModel;
  if (SELECTABLE_MODEL_IDS.has(trimmed)) return trimmed;
  return envModel;
}

export function supportsReasoningDisable(model: string): boolean {
  return /gemma-?4/i.test(model);
}

export function resolveLlmConfig(requestedModel?: unknown) {
  const openRouterKey = readEnv("OPENROUTER_API_KEY");
  const openAiKey = readEnv("OPENAI_API_KEY");

  const baseUrl = (
    readEnv("OPENAI_BASE_URL") || DEFAULT_LLM.baseUrl
  ).replace(/\/$/, "");

  const isLocal = isLocalBaseUrl(baseUrl);
  const apiKey = openRouterKey || openAiKey;
  const keySource: KeySource = openRouterKey
    ? "openrouter"
    : openAiKey
      ? "openai"
      : isLocal
        ? "local"
        : null;

  const envModel = readEnv("OPENAI_MODEL") || DEFAULT_LLM.model;
  const model = resolveRequestedModel(requestedModel, envModel);

  return {
    apiKey,
    baseUrl,
    model,
    keySource,
    canCallLive: Boolean(apiKey) || isLocal,
  };
}
