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
      "Emoji intensity: HINT. At most one soft emoji. Place it beside the most affective content word in the message (not only after the final punctuation).",
  },
  {
    value: 2,
    label: "Light",
    shortLabel: "Light",
    preview: "❤️",
    guidance:
      "Emoji intensity: LIGHT. About 1–2 affectionate emoji (❤️ 🥰). Anchor each emoji to content: put it immediately after a meaningful word it reacts to (verb, feeling word, object). At least one emoji must appear before the last word.",
  },
  {
    value: 3,
    label: "Medium",
    shortLabel: "Med",
    preview: "❤️🥰",
    guidance:
      "Emoji intensity: MEDIUM. About 2–4 affectionate emoji (❤️ 🥰 💕 🥺). Choose insertion points from the message content (after key words / between clauses). Do not park every emoji after the final punctuation — mix mid-content and optional trailing.",
  },
  {
    value: 4,
    label: "Heavy",
    shortLabel: "Heavy",
    preview: "❤️🥰💕",
    guidance:
      "Emoji intensity: HEAVY. Roughly 4–7 playful emoji. Distribute them across content words throughout the sentence (≥ half before the final word). Content-anchored placement beats end-clustering.",
  },
  {
    value: 5,
    label: "Spam",
    shortLabel: "Spam",
    preview: "❤️🥰💕✨🥺",
    guidance:
      "Emoji intensity: SPAM. Lots of affectionate emoji (💕🥰❤️✨🥺🔥) — roughly 5+ total. Weave them BETWEEN content words across the sentence (e.g. \"Did 💕 you 🥰 eat ✨?\"). A trailer-only pile after the final punctuation is a failure; most emoji must sit mid-content.",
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
- Distinct options must differ only by emoji choice and/or emoji placement.
- When adding emoji, insert them beside content words inside the sentence (based on meaning), and/or after punctuation — not only as one pile at the very end.
- Never put emoji between a word and its punctuation. Punctuation stays glued to the word ("먹었어?"). If you want emoji near the end, place them AFTER the mark ("먹었어? 🥰") — never "먹었어 🥰?" or "먹었어🥰?".
- Never drop existing punctuation. If the source ends with "?", every option must still contain that same "?".
- Prefer content-matching emoji next to the words they relate to (e.g. after "밥" use 🍚/🍽️, after "miss"/"보고" use 🥺/💭), not only generic hearts.`,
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
      "Rewrite strength: WARM REWRITE. Freely rephrase for softer affection while keeping the same meaning, length ballpark, and language. Emoji per the emoji intensity instruction (include mid-phrase emoji, not only trailing). Still never place emoji between a word and punctuation — keep \"싶어?\" / \"love!\" intact and put emoji after the mark if needed.",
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
10. Choose emoji that fit the message content (semantic match), and place them next to the words they color — not only as a trailer at the end. Examples: food/meal words → 🍚🍽️😋; love/miss → ❤️🥺💕; sleep → 😴🌙; home → 🏠. Mid-phrase placement (between words) is encouraged whenever emoji intensity is above NONE. Never insert emoji between a word and its punctuation — keep "먹었어?" intact and put emoji after the mark if needed ("먹었어? 🥰"). Generic hearts are fine as seasoning, but prefer at least one content-matching emoji when the text clearly implies a topic.`;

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
  }
  if (emojiLevel >= 1) {
    parts.push(
      "EMOJI PLACEMENT CHECK: Anchor emoji to message content (after key words, between words). Reject drafts where every emoji is only at the very end. Also reject any emoji inserted between a word and punctuation (bad: \"먹었어 🥰?\" / good: \"먹었어? 🥰\" or \"밥 🍚 먹었어?\").",
    );
  }

  return parts.join("\n\n");
}

type ContentEmojiCue = {
  pattern: RegExp;
  emojis: string[];
  label: string;
};

/** Lightweight lexicon: match message topics → suggested emoji. */
export const CONTENT_EMOJI_CUES: ContentEmojiCue[] = [
  {
    pattern: /밥|식사|먹|hungry|eat|food|meal|dinner|lunch|breakfast|brunch/i,
    emojis: ["🍚", "🍽️", "😋"],
    label: "food/meal",
  },
  {
    pattern: /커피|coffee|tea|카페|drink|마실/i,
    emojis: ["☕", "🧋", "🥤"],
    label: "drink",
  },
  {
    pattern: /사랑|love|좋아해|좋아/i,
    emojis: ["❤️", "💕", "😍"],
    label: "love",
  },
  {
    pattern: /보고\s*싶|보고싶|miss|missing|그리워/i,
    emojis: ["🥺", "💭", "💫"],
    label: "missing you",
  },
  {
    pattern: /잘\s*자|잘자|자[야ㄹ]|sleep|tired|졸려|졸려워|굿나잇|good\s*night/i,
    emojis: ["😴", "🌙", "💤"],
    label: "sleep",
  },
  {
    pattern: /집|home|들어왔|가는\s*중|on\s*my\s*way/i,
    emojis: ["🏠", "🚪", "🧸"],
    label: "home",
  },
  {
    pattern: /비|rain|눈\b|snow|날씨|weather/i,
    emojis: ["🌧️", "☔", "❄️"],
    label: "weather",
  },
  {
    pattern: /생일|birthday|축하|congrats|축하해/i,
    emojis: ["🎂", "🎉", "🥳"],
    label: "celebration",
  },
];

export function findContentEmojiCues(text: string): ContentEmojiCue[] {
  return CONTENT_EMOJI_CUES.filter((cue) => cue.pattern.test(text));
}

function findWordIndexForCue(
  tokens: string[],
  wordIndexes: number[],
  cue: ContentEmojiCue,
): number {
  for (const idx of wordIndexes) {
    if (cue.pattern.test(tokens[idx])) return idx;
  }
  // Korean cues may sit inside a longer token (먹었어)
  for (const idx of wordIndexes) {
    if (cue.pattern.test(tokens[idx].normalize("NFC"))) return idx;
  }
  return wordIndexes[0] ?? 0;
}

/** Concrete mid-content emoji examples derived from the actual source text. */
export function buildContentEmojiHints(
  text: string,
  emojiLevel: EmojiLevel = DEFAULT_EMOJI_LEVEL,
): string {
  const source = text.trim();
  if (!source) return "";

  const punctMatch = source.match(/^(.*?)([?!…\.。？！]*)$/u);
  const core = (punctMatch?.[1] ?? source).trimEnd();
  const punct = punctMatch?.[2] ?? "";

  const tokens = core.split(/(\s+)/).filter((t) => t.length > 0);
  const wordIndexes = tokens
    .map((t, i) => (/\s/.test(t) ? -1 : i))
    .filter((i) => i >= 0);

  if (wordIndexes.length === 0) {
    return `Content-based placement idea: insert emoji beside the main word before any trailing punctuation. Keep punctuation attached (no space before ?!).`;
  }

  const cues = findContentEmojiCues(source);
  const lastWordIdx = wordIndexes[wordIndexes.length - 1];

  /** Insert after a content word. If it's the last word and punct exists, put emoji AFTER punct. */
  const insertAfterToken = (tokenIdx: number, emoji: string): string => {
    const copy = [...tokens];
    if (tokenIdx === lastWordIdx && punct) {
      return `${copy.join("")}${punct} ${emoji}`;
    }
    copy[tokenIdx] = `${copy[tokenIdx]} ${emoji}`;
    return `${copy.join("")}${punct}`;
  };

  const insertAfterWord = (wordPos: number, emoji: string): string => {
    const idx = wordIndexes[Math.min(wordPos, wordIndexes.length - 1)];
    return insertAfterToken(idx, emoji);
  };

  const sprinkleAll = (emojis: string[]): string => {
    const copy = [...tokens];
    const afterPunct: string[] = [];
    wordIndexes.forEach((idx, i) => {
      const emoji = emojis[i % emojis.length];
      if (idx === lastWordIdx && punct) {
        afterPunct.push(emoji);
      } else {
        copy[idx] = `${copy[idx]} ${emoji}`;
      }
    });
    const trail = afterPunct.length ? ` ${afterPunct.join("")}` : "";
    return `${copy.join("")}${punct}${trail}`;
  };

  const examples: string[] = [];
  const cueLines: string[] = [];

  if (cues.length > 0) {
    for (const cue of cues) {
      const tokenIdx = findWordIndexForCue(tokens, wordIndexes, cue);
      const primary = cue.emojis[0];
      examples.push(insertAfterToken(tokenIdx, primary));
      const placementNote =
        tokenIdx === lastWordIdx && punct
          ? `after the punctuation following "${tokens[tokenIdx]}"`
          : `right after "${tokens[tokenIdx]}"`;
      cueLines.push(
        `- Topic "${cue.label}" detected → prefer ${cue.emojis.join(" ")} ${placementNote}.`,
      );
    }
    // Mix topical mid-word + affectionate after punct
    const firstCue = cues[0];
    const tokenIdx = findWordIndexForCue(tokens, wordIndexes, firstCue);
    if (tokenIdx !== lastWordIdx) {
      const copy = [...tokens];
      copy[tokenIdx] = `${copy[tokenIdx]} ${firstCue.emojis[0]}`;
      examples.push(
        punct
          ? `${copy.join("")}${punct} 🥰`
          : insertAfterToken(lastWordIdx, "🥰"),
      );
    } else if (wordIndexes.length >= 2) {
      const otherIdx = wordIndexes[0];
      const copy = [...tokens];
      copy[otherIdx] = `${copy[otherIdx]} ${firstCue.emojis[0]}`;
      examples.push(
        punct ? `${copy.join("")}${punct} 🥰` : `${copy.join("")} 🥰`,
      );
    }
  } else {
    examples.push(insertAfterWord(0, "❤️"));
    if (wordIndexes.length >= 2) {
      examples.push(
        insertAfterWord(Math.floor((wordIndexes.length - 1) / 2), "🥰"),
      );
    }
    examples.push(insertAfterWord(wordIndexes.length - 1, "💕"));
  }

  if (emojiLevel >= 4) {
    const spray =
      cues.length > 0
        ? [...cues.flatMap((c) => c.emojis), "🥰", "✨", "💕"]
        : ["💕", "🥰", "✨", "🥺", "❤️"];
    examples.push(sprinkleAll(spray));
  }

  if (emojiLevel >= 2 && wordIndexes.length >= 2) {
    examples.push(insertAfterWord(0, cues[0]?.emojis[0] ?? "🥺"));
  }

  const unique = [...new Set(examples)];
  const cueBlock =
    cueLines.length > 0
      ? `Semantic emoji cues for THIS message:\n${cueLines.join("\n")}\n`
      : `No strong topic cue detected — affectionate emoji are fine; still place them mid-content.\n`;

  return `${cueBlock}Content-based placement examples using THIS message (wording locked; emoji only):
${unique.map((e) => `- ${e}`).join("\n")}
Required:
- Put some emoji BETWEEN words (mid-content).
- Never insert emoji between a word and punctuation. Keep "먹었어?" / "eat?" intact; if needed, place emoji AFTER the mark ("먹었어? 🥰").
- Never drop "?" / "!".
Bad patterns: "${core} 🥰${punct}" (emoji between word and punct); "${core}${punct} ❤️🥰💕" as the ONLY pattern (all emoji trailer, no mid-content).`;
}

export function buildUserMessage(
  text: string,
  count: number,
  rewriteLevel: RewriteLevel,
  emojiLevel: EmojiLevel = DEFAULT_EMOJI_LEVEL,
): string {
  const placementHints =
    emojiLevel >= 1 ? `\n${buildContentEmojiHints(text, emojiLevel)}\n` : "";

  const spamExtra =
    emojiLevel >= 5
      ? `\nFor SPAM intensity on short messages, prefer a between-word weave such as inserting emoji after nearly every content word (see examples). Do not output trailer-only lines.\n`
      : "";

  if (rewriteLevel === 0) {
    return `Task: Keep the message below CHARACTER-IDENTICAL except for emoji inserts.

Return ONLY a JSON object {"options":["..."]} with exactly ${count} strings.
Each option must use the exact same wording as the source; vary only emoji choice and placement.
Place emoji based on content — attach them next to the words they emphasize INSIDE the sentence.
Hard requirements when emoji intensity > NONE:
- At least one emoji in EVERY option must appear mid-content (between words), not only after the final punctuation.
- Never insert emoji between a word and punctuation (bad: "먹었어 🥰?" / "eat 💕?"). Keep punctuation glued to the word; place end emoji AFTER the mark (good: "먹었어? 🥰").
- Do not drop existing punctuation.
- Prefer semantically matching emoji for detected topics (see cues), placed next to the related word when that word is not immediately before punctuation (e.g. "밥 🍚 먹었어?"); if the cue word is last, put topical emoji after the punctuation ("먹었어? 🍚") or on an earlier word.
${spamExtra}${placementHints}
No markdown fences, no commentary.

Source message:
"""
${text}
"""`;
  }

  return `Rewrite the message below into ${count} distinct affectionate alternatives.

Return ONLY a JSON object of the form {"options":["...","..."]} with exactly ${count} strings. No markdown fences, no commentary.
Place emoji based on content meaning (next to the words they color), including mid-sentence — not only trailing at the end.
Never insert emoji between a word and punctuation (bad: "그리워해 🥰?" / good: "그리워해? 🥰" or "보고 🥺 싶어").
${spamExtra}${placementHints}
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
