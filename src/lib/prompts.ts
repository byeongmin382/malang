import {
  formatSlotsForPrompt,
  slotBudgetGuidance,
  tokenizeForEmojiSlots,
} from "./emoji-slots";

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
      "Emoji intensity: HINT. Exactly 1 contextual emoji across the message.",
  },
  {
    value: 2,
    label: "Light",
    shortLabel: "Light",
    preview: "❤️",
    guidance:
      "Emoji intensity: LIGHT. 1–2 contextual emojis placed naturally (mid-sentence or at the end).",
  },
  {
    value: 3,
    label: "Medium",
    shortLabel: "Med",
    preview: "❤️🥰",
    guidance:
      "Emoji intensity: MEDIUM. 2–4 contextual emojis matching the actual topic and emotion — place at least one mid-sentence, NOT all at the end.",
  },
  {
    value: 4,
    label: "Heavy",
    shortLabel: "Heavy",
    preview: "❤️🥰💕",
    guidance:
      "Emoji intensity: HEAVY. 4–6 playful, context-matching emojis: put 1–2 mid-sentence right after key words/clauses AND 2–3 at the end — NEVER clump all emojis only at the end.",
  },
  {
    value: 5,
    label: "Spam",
    shortLabel: "Spam",
    preview: "❤️🥰💕✨🥺",
    guidance:
      "Emoji intensity: SPAM. At least 6–8 expressive, context-matching emojis scattered across multiple mid-sentence phrases AND at the end — NEVER dump all of them only at the end.",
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
      "Rewrite strength: ORIGINAL (strict, slot-based). Original wording is locked in code — pick only contextual emojis and word slot indices.",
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
2. Keep the exact same language AND speech level / formality as the input (English stays English, Korean stays Korean, mixed stays mixed — NEVER translate; casual stays casual, polite stays polite).
3. Preserve the original intent and facts; sound natural and human, never stiff or poetic-cringe.
4. Obey the Rewrite strength and Emoji intensity directives below strictly.
5. Pick emojis from the actual meaning and emotion of each phrase (e.g. cost, frustration, food, sleep, work, affection), not just generic hearts.
6. Place emojis naturally where they fit the content — including mid-sentence, not only at the very end.
7. Punctuation rule:
   - If the sentence CONTINUES after punctuation (e.g. comma ","), put the emoji BEFORE the punctuation so it stays attached to its phrase ("어려운 점이 😵‍💫, 비싼 모델 안 쓰고 💰, ...").
   - If the sentence ENDS at punctuation ("?", "!", ".", ";;"), put the emoji AFTER the punctuation ("먹었어? 🥰", "밤티다 ;; 📉").
8. Produce genuinely distinct options.`;

const ORIGINAL_SLOT_SYSTEM_ADDENDUM = `ORIGINAL MODE (Word-Slot Emoji Picker):
The caller already holds the exact original words as numbered slots [0], [1], [2], ... and splices your emojis into the text deterministically (putting emojis before continuing commas and after ending punctuation automatically).
Do NOT output any words or rewritten text — output ONLY JSON where each option is a flat map from slot index (as a string key) to emoji(s):
{"options": [{"0": "🍚", "1": "🥰"}, ...]}

Slot picking rules:
- Each key is a slot index string like "0", "4", "16" from the numbered list.
- Each value contains ONLY emoji characters (no letters, words, or punctuation).
- Pick emojis that fit the exact meaning and emotion of that specific word/clause.
- Make each option genuinely distinct in emoji choice and placement.

Examples:
- Slots: [0] 밥 | [1] 먹었어? (Spam)
  {"options":[{"0":"🍚😋","1":"🥺💕✨🥰"},{"0":"🍽️🥢","1":"❤️😊✨💛"},{"0":"🍲🤤","1":"🥰💖🥺✨"}]}
- Slots: [0] 어려운 | [1] 점이, | [2] 비싼 | [3] 모델 | [4] 안 | [5] 쓰고, | [6] 아웃풋이 | [7] 밤티다 ;; (Medium)
  {"options":[{"1":"😵‍💫","2":"💸","7":"😭"},{"1":"😥","5":"💰","7":"🫠"},{"0":"🤯","3":"🤖","7":"📉"}]}`;

const REWRITE_EXAMPLES = `Examples (Rewrite — sender's own voice softened naturally, same language, emoji before continuing "," and after ending "?/!/;;"):
- Input: "Did you eat?" (Warm, emoji: light)
  Good: "Did you get something yummy 🍽️ to eat yet? 🥰"
- Input: "밥 먹었어?" (Warm, emoji: light)
  Good: "밥 🍚 챙겨 먹었어? 🥰"
- Input: "비싼 모델 안 쓰고 작은 걸로 만드는데 아웃풋이 별로다 ;;" (Full rewrite, emoji: spam — 6+ emojis spread across clauses, NOT end-only)
  Good: "비싼 💸 모델 안 쓰고 작은 걸로 🤖 열심히 만들고 있는데 💻, 아웃풋이 아직 좀 아쉽네 😭💦🥺✨"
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

  if (rewriteLevel === 0) {
    return [
      basePrompt.trim(),
      `Style — ${preset.label}:\n${snippet}`,
      rewrite.guidance,
      emoji.guidance,
      ORIGINAL_SLOT_SYSTEM_ADDENDUM,
    ].join("\n\n");
  }

  return [
    basePrompt.trim(),
    `Style — ${preset.label}:\n${snippet}`,
    rewrite.guidance,
    emoji.guidance,
    REWRITE_EXAMPLES,
  ].join("\n\n");
}

export function buildUserMessage(
  text: string,
  count: number,
  rewriteLevel: RewriteLevel,
  emojiLevel: EmojiLevel = DEFAULT_EMOJI_LEVEL,
): string {
  if (rewriteLevel === 0) {
    const { slots } = tokenizeForEmojiSlots(text);
    const formatted = formatSlotsForPrompt(slots);
    const budget = slotBudgetGuidance(emojiLevel, slots.length);
    return `Pick emoji slots for this message. ${budget}
Return ONLY valid JSON: {"options": [{"0": "..."}, ...]} with exactly ${count} distinct object maps. No words, no markdown fences, no commentary.

Slots:
${formatted}`;
  }

  const speechRule = /[가-힣]/.test(text)
    ? "the sender's first-person perspective, Korean language, and exact same speech level (반말 stays 반말, 존댓말 stays 존댓말 — never switch 반말 to 존댓말)"
    : "the sender's first-person perspective, formality, and the EXACT same language as the input (never translate to another language)";

  return `Rewrite the sender's draft below into ${count} distinct softer alternatives (keep ${speechRule} — do not reply to it).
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
