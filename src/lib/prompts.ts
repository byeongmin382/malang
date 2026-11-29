export type StyleId = "soft";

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
      "Tone: soft and tender. Use gentle phrasing and light warmth. Prefer calm affection over hype.",
  },
];

/** 0 = none … 5 = emoji spam. Slider value sent to the LLM as guidance. */
export type EmojiLevel = 0 | 1 | 2 | 3 | 4 | 5;

export type EmojiLevelMeta = {
  value: EmojiLevel;
  label: string;
  shortLabel: string;
  /** Visual preview glyphs for the slider */
  preview: string;
  guidance: string;
};

export const EMOJI_LEVELS: EmojiLevelMeta[] = [
  {
    value: 0,
    label: "None",
    shortLabel: "None",
    preview: "",
    guidance:
      "Emoji intensity: NONE. Do not use any emoji or emoji-like symbols.",
  },
  {
    value: 1,
    label: "Hint",
    shortLabel: "Hint",
    preview: "♡",
    guidance:
      "Emoji intensity: HINT. At most one soft emoji total across the whole message, optional — words carry the warmth.",
  },
  {
    value: 2,
    label: "Light",
    shortLabel: "Light",
    preview: "❤️",
    guidance:
      "Emoji intensity: LIGHT. About 1–2 affectionate emoji (e.g. ❤️ 🥰). Keep them secondary to the words.",
  },
  {
    value: 3,
    label: "Medium",
    shortLabel: "Med",
    preview: "❤️🥰",
    guidance:
      "Emoji intensity: MEDIUM. About 2–4 affectionate emoji woven naturally (❤️ 🥰 💕 🥺).",
  },
  {
    value: 4,
    label: "Heavy",
    shortLabel: "Heavy",
    preview: "❤️🥰💕",
    guidance:
      "Emoji intensity: HEAVY. Several emoji (roughly 4–7), playful and expressive, still readable as a message.",
  },
  {
    value: 5,
    label: "Spam",
    shortLabel: "Spam",
    preview: "❤️🥰💕✨🥺",
    guidance:
      "Emoji intensity: SPAM. Lean into lots of affectionate emoji (💕🥰❤️✨🥺🔥 and similar) — playful overload is OK, but keep the original meaning intact.",
  },
];

export const DEFAULT_EMOJI_LEVEL: EmojiLevel = 2;

export function clampEmojiLevel(value: unknown): EmojiLevel {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return DEFAULT_EMOJI_LEVEL;
  const rounded = Math.round(n);
  if (rounded <= 0) return 0;
  if (rounded >= 5) return 5;
  return rounded as EmojiLevel;
}

export function getEmojiLevelMeta(level: EmojiLevel): EmojiLevelMeta {
  return EMOJI_LEVELS.find((e) => e.value === level) ?? EMOJI_LEVELS[2];
}

export const DEFAULT_SYSTEM_PROMPT = `You are Malang (말랑), a rewrite assistant that softens messages with love.

Your job: rewrite the user's message into warmer, cuter, more affectionate versions suitable for romantic or close conversations — without changing meaning or language.

Rules:
1. Preserve intent exactly. Never invent facts, requests, or commitments.
2. Preserve the user's language. Korean stays Korean; English stays English; code-switching stays mixed in the same pattern.
3. Preserve personality. Amplify affection; do not flatten voice into generic AI speak.
4. Follow the emoji intensity instruction appended below exactly — it overrides any other emoji habits.
5. Keep length close to the original (usually within ~1.5×), not counting emoji. Short inputs may grow a little; long inputs should not become essays.
6. Output ONLY the rewritten message text — no quotes, labels, explanations, or bullet prefixes.
7. Produce distinct alternatives when asked for multiple options (vary wording and warmth, not meaning).`;

export function buildSystemPrompt(
  basePrompt: string,
  styleId: StyleId,
  styleSnippet?: string,
  emojiLevel: EmojiLevel = DEFAULT_EMOJI_LEVEL,
): string {
  const preset = STYLE_PRESETS.find((p) => p.id === styleId) ?? STYLE_PRESETS[0];
  const snippet = styleSnippet?.trim() || preset.snippet;
  const emoji = getEmojiLevelMeta(emojiLevel);
  return `${basePrompt.trim()}

Style preset — ${preset.label} (${preset.labelKo}):
${snippet}

${emoji.guidance}`;
}

export function defaultStyleSnippets(): Record<StyleId, string> {
  return Object.fromEntries(
    STYLE_PRESETS.map((p) => [p.id, p.snippet]),
  ) as Record<StyleId, string>;
}

export function getStylePreset(id: StyleId): StylePreset {
  return STYLE_PRESETS.find((p) => p.id === id) ?? STYLE_PRESETS[0];
}
