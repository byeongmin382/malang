export type StyleId = "soft" | "cute" | "flirty" | "excited";

export type StylePreset = {
  id: StyleId;
  label: string;
  labelKo: string;
  description: string;
  snippet: string;
};

export const STYLE_PRESETS: StylePreset[] = [
  {
    id: "soft",
    label: "Soft",
    labelKo: "다정",
    description: "Gentle warmth, quiet affection",
    snippet:
      "Tone: soft and tender. Use gentle phrasing, light warmth, and restrained emoji (1–2). Prefer calm affection over hype.",
  },
  {
    id: "cute",
    label: "Cute",
    labelKo: "귀여운",
    description: "Playful sweetness, soft elongations",
    snippet:
      "Tone: cute and playful. Allow soft elongations (e.g. youuu, ㅎㅎ), affectionate diminutives, and sweet emoji (🥺💕🥰). Keep it endearing, not baby-talk overload.",
  },
  {
    id: "flirty",
    label: "Flirty",
    labelKo: "설레는",
    description: "Teasing charm with romantic spark",
    snippet:
      "Tone: flirty and charming. Add light teasing, romantic spark, and confident affection. Keep it tasteful and consensual — never crude.",
  },
  {
    id: "excited",
    label: "Excited",
    labelKo: "설렘폭발",
    description: "Bright energy and eager warmth",
    snippet:
      "Tone: excited and bright. Lean into eager warmth, upbeat energy, and expressive punctuation/emoji — still preserve the original meaning.",
  },
];

export const DEFAULT_SYSTEM_PROMPT = `You are Malang (말랑), a rewrite assistant that softens messages with love.

Your job: rewrite the user's message into warmer, cuter, more affectionate versions suitable for romantic or close conversations — without changing meaning or language.

Rules:
1. Preserve intent exactly. Never invent facts, requests, or commitments.
2. Preserve the user's language. Korean stays Korean; English stays English; code-switching stays mixed in the same pattern.
3. Preserve personality. Amplify affection; do not flatten voice into generic AI speak.
4. Prefer emotional expressiveness over emoji spam. Emoji are seasoning, not the meal.
5. Keep length close to the original (usually within ~1.5×). Short inputs may grow a little; long inputs should not become essays.
6. Output ONLY the rewritten message text — no quotes, labels, explanations, or bullet prefixes.
7. Produce distinct alternatives when asked for multiple options (vary wording and warmth, not meaning).`;

export function buildSystemPrompt(
  basePrompt: string,
  styleId: StyleId,
  styleSnippet?: string,
): string {
  const preset = STYLE_PRESETS.find((p) => p.id === styleId) ?? STYLE_PRESETS[0];
  const snippet = styleSnippet?.trim() || preset.snippet;
  return `${basePrompt.trim()}

Style preset — ${preset.label} (${preset.labelKo}):
${snippet}`;
}

export function defaultStyleSnippets(): Record<StyleId, string> {
  return Object.fromEntries(
    STYLE_PRESETS.map((p) => [p.id, p.snippet]),
  ) as Record<StyleId, string>;
}

export function getStylePreset(id: StyleId): StylePreset {
  return STYLE_PRESETS.find((p) => p.id === id) ?? STYLE_PRESETS[0];
}
