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

/** Soft style when rewrite strength is ORIGINAL — must not fight the hard wording lock. */
export const SOFT_STYLE_ORIGINAL_SNIPPET =
  "Tone: soft and tender — express softness ONLY through emoji choice and placement. Do not rephrase, soften particles, add elongations (~), or change any non-emoji characters.";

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
      "Emoji intensity: HINT. At most one soft emoji total. Prefer placing it mid-phrase after an affective word (e.g. \"love ❤️ you\" / \"사랑해 ❤️\") rather than only at the very end — end placement is OK if mid-phrase feels unnatural.",
  },
  {
    value: 2,
    label: "Light",
    shortLabel: "Light",
    preview: "❤️",
    guidance:
      "Emoji intensity: LIGHT. About 1–2 affectionate emoji (❤️ 🥰). Put at least one mid-sentence or mid-phrase (after a key word), not only trailing at the end. Example patterns: \"Did you 🥰 eat?\" / \"밥 먹었어 ❤️?\".",
  },
  {
    value: 3,
    label: "Medium",
    shortLabel: "Med",
    preview: "❤️🥰",
    guidance:
      "Emoji intensity: MEDIUM. About 2–4 affectionate emoji (❤️ 🥰 💕 🥺). Mix placements: some mid-phrase AND optionally trailing — avoid dumping every emoji only at the end. Example: \"I 💕 miss you 🥺 so much\".",
  },
  {
    value: 4,
    label: "Heavy",
    shortLabel: "Heavy",
    preview: "❤️🥰💕",
    guidance:
      "Emoji intensity: HEAVY. Roughly 4–7 playful emoji. Scatter them through the message (between words / after clauses), not a single end cluster. Aim for ≥ half of emoji appearing before the final word.",
  },
  {
    value: 5,
    label: "Spam",
    shortLabel: "Spam",
    preview: "❤️🥰💕✨🥺",
    guidance:
      "Emoji intensity: SPAM. Lots of affectionate emoji (💕🥰❤️✨🥺🔥). Weave them throughout the sentence (mid-word boundaries and mid-phrase), not only a long trailer at the end. Still keep the text readable.",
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
    guidance: `Rewrite strength: ORIGINAL (HARD CONSTRAINT — highest priority).
- Keep the user's wording EXACTLY: same words, order, spelling, spacing, and punctuation.
- Never add or remove any non-emoji word, particle, elongation, or symbol (no ~, …, !!, ㅎㅎ, etc. unless already in the input).
- The ONLY allowed change is inserting emoji (and spaces next to emoji if needed for readability).
- High emoji intensity does NOT unlock rephrasing — still ORIGINAL text + emoji only.
- Distinct options must differ only by emoji choice and/or emoji placement.`,
  },
  {
    value: 1,
    label: "Tiny touch",
    shortLabel: "Tiny",
    guidance:
      "Rewrite strength: TINY TOUCH. Keep almost all original wording. At most a minimal softener (e.g. a trailing ~ or one gentle particle). No full rephrase. Emoji per the emoji intensity instruction (prefer some mid-phrase placement).",
  },
  {
    value: 2,
    label: "Light edit",
    shortLabel: "Light",
    guidance:
      "Rewrite strength: LIGHT EDIT. Stay close to the original sentence. Small affectionate tweaks only (a softer verb, light warmth). Most words should still match the input. Emoji per the emoji intensity instruction.",
  },
  {
    value: 3,
    label: "Warm rewrite",
    shortLabel: "Warm",
    guidance:
      "Rewrite strength: WARM REWRITE. Freely rephrase for softer affection while keeping the same meaning, length ballpark, and language. Emoji per the emoji intensity instruction (include mid-phrase emoji, not only trailing).",
  },
  {
    value: 4,
    label: "Expressive",
    shortLabel: "Expr",
    guidance:
      "Rewrite strength: EXPRESSIVE. Clear affectionate rewrite — more playful or tender wording is fine as long as intent and language stay the same. Emoji per the emoji intensity instruction.",
  },
  {
    value: 5,
    label: "Full rewrite",
    shortLabel: "Full",
    guidance:
      "Rewrite strength: FULL REWRITE. Fully rewrite into a warmer, more affectionate message. Preserve meaning and language only — wording may change freely. Emoji per the emoji intensity instruction.",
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

export const DEFAULT_SYSTEM_PROMPT = `You are Malang (말랑), a rewrite assistant that softens messages with love.

Your job: transform the user's message into warmer, more affectionate versions suitable for romantic or close conversations — without changing meaning or language — following the rewrite-strength and emoji-intensity instructions appended below.

Rules:
1. Preserve intent exactly. Never invent facts, requests, or commitments.
2. Preserve the user's language. Korean stays Korean; English stays English; code-switching stays mixed in the same pattern.
3. Preserve personality. Amplify affection; do not flatten voice into generic AI speak.
4. Follow the rewrite-strength instruction appended below exactly — it controls how much wording may change.
5. Follow the emoji intensity instruction appended below exactly — it overrides any other emoji habits.
6. Unless rewrite strength is FULL REWRITE, keep length close to the original (usually within ~1.5×), not counting emoji.
7. If rewrite strength is ORIGINAL, _never_ add or remove additional word to the text except for emojis. This is critical.
8. Output ONLY the rewritten message text — no quotes, labels, explanations, or bullet prefixes.
9. Produce distinct alternatives when asked for multiple options (vary within the rewrite-strength limits; at ORIGINAL strength, vary emoji placement/choice only).
10. Emojis need not be placed only at the end of the sentence. Feel free to put it in the middle of the sentence.`;

export function resolveStyleSnippet(
  styleId: StyleId,
  styleSnippet: string | undefined,
  rewriteLevel: RewriteLevel,
): string {
  const preset = STYLE_PRESETS.find((p) => p.id === styleId) ?? STYLE_PRESETS[0];
  const custom = styleSnippet?.trim();

  // ORIGINAL + default Soft "gentle phrasing" fights the wording lock — neutralize it.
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

  const parts = [
    basePrompt.trim(),
    `Style preset — ${preset.label} (${preset.labelKo}):\n${snippet}`,
    emoji.guidance,
    rewrite.guidance,
  ];

  if (rewriteLevel === 0) {
    parts.push(
      "FINAL CHECK (ORIGINAL): Before answering, verify each option’s text with all emoji removed matches the source message exactly (ignoring spaces only immediately adjacent to inserted emoji). If not, fix it.",
    );
  } else if (emojiLevel >= 2) {
    parts.push(
      "EMOJI PLACEMENT CHECK: Prefer mid-phrase emoji; do not put every emoji only at the end.",
    );
  }

  return parts.join("\n\n");
}

export function buildUserMessage(
  text: string,
  count: number,
  rewriteLevel: RewriteLevel,
): string {
  if (rewriteLevel === 0) {
    return `Task: Keep the message below CHARACTER-IDENTICAL except for emoji inserts.

Return ONLY a JSON object {"options":["..."]} with exactly ${count} strings.
Each option must use the exact same wording as the source; vary only emoji choice and placement (include mid-phrase placements when emoji intensity asks for more than none).
No markdown fences, no commentary.

Source message:
"""
${text}
"""`;
  }

  return `Rewrite the message below into ${count} distinct affectionate alternatives.

Return ONLY a JSON object of the form {"options":["...","..."]} with exactly ${count} strings. No markdown fences, no commentary.
When using emoji, prefer some mid-phrase placement — not only trailing at the end.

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
