/** Default LLM endpoints. On-device target: Gemma 4 E2B (local Ollama / LiteRT-LM). */
export const DEFAULT_LLM = {
  /** OpenRouter OpenAI-compatible base URL (used when OPENAI_BASE_URL is unset) */
  baseUrl: "https://openrouter.ai/api/v1",
  /** Hosted OpenRouter default (Gemma 4 26B A4B paid) */
  model: "google/gemma-4-26b-a4b-it",
  /** Default local model when OPENAI_BASE_URL points to localhost (Ollama) */
  localModel: "gemma4:e2b",
} as const;

export type ModelOptionId =
  | "env"
  | "google/gemma-4-26b-a4b-it"
  | "google/gemma-4-26b-a4b-it:free"
  | "google/gemma-3-4b-it";

export type ModelOption = {
  id: ModelOptionId;
  label: string;
  tag: string;
};

/**
 * Models selectable from the playground UI.
 * Gemma 4 E2B is the locked-in on-device target — run it locally via Ollama
 * (OPENAI_BASE_URL=http://localhost:11434/v1, OPENAI_MODEL=gemma4:e2b) under "Gemma 4 E2B".
 */
export const MODEL_OPTIONS: ModelOption[] = [
  {
    id: "env",
    label: "Gemma 4 E2B",
    tag: "Local · Env default",
  },
  {
    id: "google/gemma-4-26b-a4b-it",
    label: "Gemma 4 26B A4B",
    tag: "OpenRouter · paid",
  },
  {
    id: "google/gemma-4-26b-a4b-it:free",
    label: "Gemma 4 26B A4B",
    tag: "OpenRouter · free",
  },
  {
    id: "google/gemma-3-4b-it",
    label: "Gemma 3 4B",
    tag: "Legacy baseline",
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

export function isLocalBaseUrl(url: string): boolean {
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

/**
 * Disable thinking tokens on Gemma 4 so latency stays fast and output isn't truncated.
 * - Local Ollama / llama.cpp: `think: false` + `reasoning_effort: "none"`
 * - OpenRouter: `reasoning: { enabled: false }`
 */
export function applyThinkingDisable(
  payload: Record<string, unknown>,
  model: string,
  isLocal: boolean,
): void {
  if (!supportsReasoningDisable(model)) return;
  if (isLocal) {
    payload.think = false;
    payload.reasoning_effort = "none";
  } else {
    payload.reasoning = { enabled: false };
  }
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

  const fallbackModel = isLocal ? DEFAULT_LLM.localModel : DEFAULT_LLM.model;
  const envModel = readEnv("OPENAI_MODEL") || fallbackModel;
  const model = resolveRequestedModel(requestedModel, envModel);

  return {
    apiKey,
    baseUrl,
    model,
    isLocal,
    keySource,
    canCallLive: Boolean(apiKey) || isLocal,
  };
}
