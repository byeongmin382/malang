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

/** Soft style when rewrite strength is ORIGINAL — must not conflict with wording lock. */
export const SOFT_STYLE_ORIGINAL_SNIPPET =
  "Tone: soft and tender — express warmth ONLY through emoji choice and placement. Do not rephrase or change any non-emoji characters.";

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
    guidance: "Emoji intensity: NONE. Do not use any emoji.",
  },
  {
    value: 1,
    label: "Hint",
    shortLabel: "Hint",
    preview: "♡",
    guidance:
      "Emoji intensity: HINT. At most 1 contextual emoji across the message.",
  },
  {
    value: 2,
    label: "Light",
    shortLabel: "Light",
    preview: "❤️",
    guidance:
      "Emoji intensity: LIGHT. About 1–2 contextual emojis placed naturally (mid-sentence or after punctuation, not only end-clustered).",
  },
  {
    value: 3,
    label: "Medium",
    shortLabel: "Med",
    preview: "❤️🥰",
    guidance:
      "Emoji intensity: MEDIUM. About 2–4 contextual emojis matching the actual topic and emotion, mixed between mid-sentence and clause breaks.",
  },
  {
    value: 4,
    label: "Heavy",
    shortLabel: "Heavy",
    preview: "❤️🥰💕",
    guidance:
      "Emoji intensity: HEAVY. About 4–6 playful, context-matching emojis woven naturally across clauses — not dumped only at the very end.",
  },
  {
    value: 5,
    label: "Spam",
    shortLabel: "Spam",
    preview: "❤️🥰💕✨🥺",
    guidance:
      "Emoji intensity: SPAM. Generous, expressive emojis (6+) scattered across phrases based on meaning and feeling — avoid dumping all of them in a single tail after the last word.",
  },
];

export const DEFAULT_EMOJI_LEVEL: EmojiLevel = 2;

/** 0 = keep original wording (emoji only) … 5 = full affectionate rewrite */
export type RewriteLevel = 0 | 1 | 2 | 3 | 4 | 5;

export type RewriteLevelMeta = {
  value: RewriteLevel;
  label: string;
  shortLabel: string;
  guidance: string;
};

export const REWRITE_LEVELS: RewriteLevelMeta[] = [
  {
    value: 0,
    label: "Original",
    shortLabel: "Orig",
    guidance:
      "Rewrite strength: ORIGINAL (strict). Keep every original word, particle, spelling, and punctuation mark IDENTICAL. Never add, drop, or rephrase any non-emoji text. Only insert emojis.",
  },
  {
    value: 1,
    label: "Tiny touch",
    shortLabel: "Tiny",
    guidance:
      "Rewrite strength: TINY TOUCH. Keep almost all original wording; at most one gentle softener (e.g. a trailing ~ or softer ending).",
  },
  {
    value: 2,
    label: "Light edit",
    shortLabel: "Light",
    guidance:
      "Rewrite strength: LIGHT EDIT. Stay close to the original phrasing with small affectionate tweaks for warmth.",
  },
  {
    value: 3,
    label: "Warm rewrite",
    shortLabel: "Warm",
    guidance:
      "Rewrite strength: WARM REWRITE. Rephrase naturally into softer, warmer partner-talk while keeping the exact meaning, language, and rough length.",
  },
  {
    value: 4,
    label: "Expressive",
    shortLabel: "Expr",
    guidance:
      "Rewrite strength: EXPRESSIVE. Clearly rephrase with affectionate, relationship-native warmth while keeping intent and language intact.",
  },
  {
    value: 5,
    label: "Full rewrite",
    shortLabel: "Full",
    guidance:
      "Rewrite strength: FULL REWRITE. Do NOT copy the input verbatim — actively rewrite the phrasing into a warmer, softer, affectionate version while preserving the exact meaning, nuance, and language.",
  },
];

export const DEFAULT_REWRITE_LEVEL: RewriteLevel = 3;

function clampLevel(value: unknown, fallback: number): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  const rounded = Math.round(n);
  if (rounded <= 0) return 0;
  if (rounded >= 5) return 5;
  return rounded;
}

export function clampEmojiLevel(value: unknown): EmojiLevel {
  return clampLevel(value, DEFAULT_EMOJI_LEVEL) as EmojiLevel;
}

export function clampRewriteLevel(value: unknown): RewriteLevel {
  return clampLevel(value, DEFAULT_REWRITE_LEVEL) as RewriteLevel;
}

export function getEmojiLevelMeta(level: EmojiLevel): EmojiLevelMeta {
  return EMOJI_LEVELS.find((e) => e.value === level) ?? EMOJI_LEVELS[2];
}

export function getRewriteLevelMeta(level: RewriteLevel): RewriteLevelMeta {
  return REWRITE_LEVELS.find((e) => e.value === level) ?? REWRITE_LEVELS[3];
}

export const DEFAULT_SYSTEM_PROMPT = `You are Malang (말랑), an assistant that softens a sender's draft message with warmth and affection for close or romantic chats.

Rules:
1. Rewrite AS THE SENDER editing their own draft — NEVER reply to the message, answer it, or comfort the sender as the recipient.
2. Keep the exact same language as the input (English stays English, Korean stays Korean, mixed stays mixed — NEVER translate).
3. Preserve the original intent and facts; sound natural and human, never stiff or poetic-cringe.
4. Obey the Rewrite strength and Emoji intensity directives below strictly.
5. Pick emojis from the actual meaning and emotion of each phrase (e.g. cost, frustration, food, sleep, work, affection), not just generic hearts.
6. Place emojis naturally where they fit the content — including mid-sentence, not only at the very end.
7. Punctuation rule:
   - If the sentence CONTINUES after punctuation (e.g. comma ","), put the emoji BEFORE the punctuation so it stays attached to its phrase ("어려운 점이 😵‍💫, 비싼 모델 안 쓰고 💰, ...").
   - If the sentence ENDS at punctuation ("?", "!", ".", ";;"), put the emoji AFTER the punctuation ("먹었어? 🥰", "밤티다 ;; 📉").
8. Produce genuinely distinct options.`;

const ORIGINAL_EXAMPLES = `Examples (ORIGINAL — exact wording & language preserved, contextual emojis only):
- Input: "밥 먹었어?" (emoji: medium)
  Good: "밥 🍚 먹었어? 🥺"
- Input: "야근해서 너무 피곤해;;" (emoji: medium)
  Good: "야근해서 💻 너무 피곤해;; 🫠💤"
- Input: "어려운 점이, 비싼 모델 안 쓰고 만들고 있는데 좀 아쉽다;;" (emoji: medium)
  Good: "어려운 점이 😵‍💫, 비싼 💸 모델 안 쓰고 만들고 있는데 🤖 좀 아쉽다;; 😭"
- Input: "Did you get home safe?" (emoji: light)
  Good: "Did you get 🏠 home safe? 🥰"`;

const REWRITE_EXAMPLES = `Examples (Rewrite — sender's own voice softened naturally, same language, emoji before continuing "," and after ending "?/!/;;"):
- Input: "Did you eat?" (Warm, emoji: light)
  Good: "Did you get something yummy 🍽️ to eat yet? 🥰"
- Input: "밥 먹었어?" (Warm, emoji: light)
  Good: "밥 🍚 챙겨 먹었어? 🥰"
- Input: "비싼 모델 안 쓰고 작은 걸로 만드는데 아웃풋이 별로다 ;;" (Full rewrite, emoji: heavy)
  Good: "비싼 💸 모델 안 쓰고 작은 걸로 만들고 있는데 🤖, 아웃풋이 아직 좀 아쉽네 😭💦"
- Input: "I'm tired from work today" (Warm, emoji: medium)
  Good: "Work 💻 really wiped me out today 🫠, I just wanna curl up and rest 🥰"`;

export function resolveStyleSnippet(
  styleId: StyleId,
  styleSnippet: string | undefined,
  rewriteLevel: RewriteLevel,
): string {
  const preset = STYLE_PRESETS.find((p) => p.id === styleId) ?? STYLE_PRESETS[0];
  const custom = styleSnippet?.trim();

  if (rewriteLevel === 0) {
    if (!custom || custom === preset.snippet) return SOFT_STYLE_ORIGINAL_SNIPPET;
    return `${SOFT_STYLE_ORIGINAL_SNIPPET}\nUser style notes (emoji/tone only — wording stays locked):\n${custom}`;
  }

  if (custom) return custom;
  return preset.snippet;
}

export function buildSystemPrompt(
  basePrompt: string,
  styleId: StyleId,
  styleSnippet?: string,
  emojiLevel: EmojiLevel = DEFAULT_EMOJI_LEVEL,
  rewriteLevel: RewriteLevel = DEFAULT_REWRITE_LEVEL,
): string {
  const preset = STYLE_PRESETS.find((p) => p.id === styleId) ?? STYLE_PRESETS[0];
  const snippet = resolveStyleSnippet(styleId, styleSnippet, rewriteLevel);
  const emoji = getEmojiLevelMeta(emojiLevel);
  const rewrite = getRewriteLevelMeta(rewriteLevel);
  const examples = rewriteLevel === 0 ? ORIGINAL_EXAMPLES : REWRITE_EXAMPLES;

  return [
    basePrompt.trim(),
    `Style — ${preset.label}:\n${snippet}`,
    rewrite.guidance,
    emoji.guidance,
    examples,
  ].join("\n\n");
}

export function buildUserMessage(
  text: string,
  count: number,
  rewriteLevel: RewriteLevel,
): string {
  if (rewriteLevel === 0) {
    return `Insert emojis into the sender's message below WITHOUT changing any words, spelling, language, or punctuation.
Return ONLY valid JSON: {"options":["...", "..."]} with exactly ${count} distinct strings. No markdown fences or commentary.

Message:
"""
${text}
"""`;
  }

  return `Rewrite the sender's draft below into ${count} distinct softer alternatives (keep the sender's first-person perspective and the EXACT same language — do not reply to it or translate it).
Return ONLY valid JSON: {"options":["...", "..."]} with exactly ${count} strings. No markdown fences or commentary.

Message:
"""
${text}
"""`;
}

export function defaultStyleSnippets(): Record<StyleId, string> {
  return Object.fromEntries(
    STYLE_PRESETS.map((p) => [p.id, p.snippet]),
  ) as Record<StyleId, string>;
}

export function getStylePreset(id: StyleId): StylePreset {
  return STYLE_PRESETS.find((p) => p.id === id) ?? STYLE_PRESETS[0];
}
