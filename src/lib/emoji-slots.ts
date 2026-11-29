import type { EmojiLevel } from "./prompts";

export type TextSlot = {
  index: number;
  /** Exact token text (may include attached trailing punctuation like "밤티다 ;;") */
  raw: string;
  /** Exact whitespace immediately following this token in the original text */
  trailingSpace: string;
};

export type EmojiSlotPick = {
  i: number;
  e: string;
};

/** Continuing punctuation where emoji belongs BEFORE the mark (e.g. "점이 😵‍💫,"). */
const CONTINUING_PUNCT_RE = /([,，、/—–]+)$/;

/** Standalone punctuation token (e.g. ";;", "?!", "...") that should attach to the preceding word. */
const STANDALONE_PUNCT_RE = /^[,，、/—–?!…\.。？！;]+$/;

/**
 * Extract only valid emoji sequences (pictographs + ZWJ + variation selectors + skin-tone/flag modifiers).
 * Strips any hallucinated letters, digits, or punctuation so ORIGINAL wording lock is 100% deterministic.
 */
const EMOJI_CLUSTER_RE =
  /(?:\p{Regional_Indicator}{2}|\p{Extended_Pictographic}(?:[\uFE0E\uFE0F]|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:[\uFE0E\uFE0F]|\p{Emoji_Modifier})?)*)/gu;

export function sanitizeEmojiOnly(value: string): string {
  const matches = value.match(EMOJI_CLUSTER_RE);
  return matches ? matches.join("") : "";
}

/**
 * Tokenize text into numbered word slots while preserving exact original whitespace.
 * Standalone punctuation tokens (like ";;" in "밤티다 ;;") are merged onto the preceding slot
 * so emojis placed on that slot naturally land AFTER sentence-ending punctuation.
 */
export function tokenizeForEmojiSlots(text: string): {
  leadingSpace: string;
  slots: TextSlot[];
} {
  const leadingMatch = text.match(/^\s*/);
  const leadingSpace = leadingMatch ? leadingMatch[0] : "";
  const rest = text.slice(leadingSpace.length);
  if (!rest) return { leadingSpace, slots: [] };

  const parts = rest.split(/(\s+)/);
  const slots: TextSlot[] = [];

  for (let p = 0; p < parts.length; p += 2) {
    const token = parts[p];
    if (!token) continue;
    const trailingSpace = parts[p + 1] ?? "";

    if (slots.length > 0 && STANDALONE_PUNCT_RE.test(token)) {
      const prev = slots[slots.length - 1];
      prev.raw = `${prev.raw}${prev.trailingSpace}${token}`;
      prev.trailingSpace = trailingSpace;
    } else {
      slots.push({
        index: slots.length,
        raw: token,
        trailingSpace,
      });
    }
  }

  return { leadingSpace, slots };
}

/** Format numbered slots for the LLM prompt: [0] 밥 | [1] 먹었어? */
export function formatSlotsForPrompt(slots: TextSlot[]): string {
  return slots.map((s) => `[${s.index}] ${s.raw}`).join(" | ");
}

/**
 * Deterministically splice emoji picks into the original text:
 * - Never modifies any non-emoji character or whitespace of the original message.
 * - Continuing punctuation (",", "—", "/"): emoji goes BEFORE the punctuation ("점이 😵‍💫,").
 * - Sentence-ending punctuation ("?", "!", ".", ";;") or plain word: emoji goes AFTER ("먹었어? 🥰", "밤티다 ;; 📉").
 */
export function applyEmojiSlots(text: string, picks: EmojiSlotPick[]): string {
  const { leadingSpace, slots } = tokenizeForEmojiSlots(text);
  if (slots.length === 0 || picks.length === 0) return text;

  const byIndex = new Map<number, string[]>();
  for (const pick of picks) {
    const idx = Math.round(pick.i);
    if (!Number.isFinite(idx) || idx < 0 || idx >= slots.length) continue;
    const clean = sanitizeEmojiOnly(pick.e);
    if (!clean) continue;
    const list = byIndex.get(idx) ?? [];
    list.push(clean);
    byIndex.set(idx, list);
  }

  if (byIndex.size === 0) return text;

  let out = leadingSpace;
  for (const slot of slots) {
    const emojis = byIndex.get(slot.index);
    if (!emojis || emojis.length === 0) {
      out += slot.raw + slot.trailingSpace;
      continue;
    }

    const joinedEmoji = emojis.join("");
    const contMatch = slot.raw.match(CONTINUING_PUNCT_RE);
    if (contMatch && contMatch.index !== undefined && contMatch.index > 0) {
      const stem = slot.raw.slice(0, contMatch.index);
      const punct = contMatch[1];
      out += `${stem} ${joinedEmoji}${punct}${slot.trailingSpace}`;
    } else {
      out += `${slot.raw} ${joinedEmoji}${slot.trailingSpace}`;
    }
  }

  return out;
}

export function slotBudgetGuidance(
  emojiLevel: EmojiLevel,
  slotCount: number,
): string {
  const lastIdx = Math.max(0, slotCount - 1);
  const spreadHint =
    slotCount >= 2
      ? `Include at least one mid-sentence key (< "${lastIdx}") AND "${lastIdx}" — never put emojis only on "${lastIdx}".`
      : `Use key "0".`;

  switch (emojiLevel) {
    case 0:
      return "Place 0 emojis.";
    case 1:
      return "Use exactly 1 key with 1 emoji.";
    case 2:
      return slotCount >= 2
        ? `Use 1–2 keys with 1 emoji each (mid-sentence or "${lastIdx}").`
        : `Use key "0" with 1–2 emojis.`;
    case 3:
      return `Use 2–3 different keys with 1 emoji per key (2–4 emojis total). ${spreadHint}`;
    case 4:
      return `Use 2–4 different keys with 1–2 emojis per key (4–6 emojis total). ${spreadHint}`;
    case 5:
      return `Use multiple keys with 1–3 emojis per key (6–9 emojis total, mixing mid-sentence phrases and "${lastIdx}"). ${spreadHint}`;
  }
}

function normalizePick(item: unknown): EmojiSlotPick | null {
  if (!item || typeof item !== "object") return null;
  const rec = item as Record<string, unknown>;
  const rawIdx = rec.i ?? rec.index ?? rec.slot;
  const rawEmoji = rec.e ?? rec.emoji ?? rec.emojis;
  const idx = typeof rawIdx === "number" ? rawIdx : Number(rawIdx);
  if (!Number.isFinite(idx) || typeof rawEmoji !== "string") return null;
  const clean = sanitizeEmojiOnly(rawEmoji);
  if (!clean) return null;
  return { i: idx, e: clean };
}

function extractPicksFromOption(opt: unknown): EmojiSlotPick[] {
  if (Array.isArray(opt)) {
    return opt
      .map(normalizePick)
      .filter((p): p is EmojiSlotPick => p !== null);
  }
  if (opt && typeof opt === "object") {
    const picks: EmojiSlotPick[] = [];
    for (const [k, v] of Object.entries(opt as Record<string, unknown>)) {
      const idx = Number(k);
      if (Number.isFinite(idx) && typeof v === "string") {
        const clean = sanitizeEmojiOnly(v);
        if (clean) picks.push({ i: idx, e: clean });
      }
    }
    return picks;
  }
  return [];
}

/** Try standard JSON parse first, then light bracket repair for small local models. */
function tryParseOptionsJson(cleaned: string): unknown[] | null {
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;

  const slice = cleaned.slice(start, end + 1);
  const candidates = [
    slice,
    // Common 2B slip: missing one closing `]` right before final `}`
    slice.replace(/\}\s*\}$/, "}]}"),
    slice.replace(/\]\s*\}$/, "]]}"),
  ];

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate) as { options?: unknown };
      if (Array.isArray(parsed.options)) return parsed.options;
    } catch {
      // try next candidate
    }
  }
  return null;
}

/**
 * Lenient fallback when a small on-device model drops a closing quote or bracket
 * (e.g. `{"0": "🏡💖", "2": "🚗💨}`). Extracts each `{...}` map and keeps only emoji chars.
 */
function fallbackExtractSlotGroups(cleaned: string): EmojiSlotPick[][] {
  const groups: EmojiSlotPick[][] = [];
  const inner = cleaned.replace(/^[\s\S]*?"options"\s*:\s*\[?/, "");
  const blockRe = /\{([^{}]+)\}/g;
  const pairRe = /"?(\d+)"?\s*:\s*"?([^",}\]\n]+)/g;

  for (const block of inner.matchAll(blockRe)) {
    const picks: EmojiSlotPick[] = [];
    for (const pair of block[1].matchAll(pairRe)) {
      const idx = Number(pair[1]);
      const clean = sanitizeEmojiOnly(pair[2]);
      if (Number.isFinite(idx) && clean) {
        picks.push({ i: idx, e: clean });
      }
    }
    if (picks.length > 0) groups.push(picks);
  }
  return groups;
}

/**
 * Parse structured slot-based JSON:
 *   Primary (flat map per option): {"options": [{"0":"🍚","1":"🥰"}, ...]}
 *   Also supports array-of-objects: {"options": [[{"i":0,"e":"🍚"}], ...]}
 *   Falls back to lenient `{...}` extraction if a small model omits a quote/bracket.
 */
export function parseSlotOptions(
  content: string,
  text: string,
  count: number,
): string[] {
  const cleaned = content
    .replace(/```(?:json)?/gi, "")
    .replace(/```/g, "")
    .trim();

  const rawOptions = tryParseOptionsJson(cleaned);
  if (rawOptions) {
    const results: string[] = [];
    for (const opt of rawOptions) {
      const picks = extractPicksFromOption(opt);
      if (picks.length > 0) {
        results.push(applyEmojiSlots(text, picks));
      }
    }
    if (results.length > 0) return results.slice(0, count);
  }

  return fallbackExtractSlotGroups(cleaned)
    .map((picks) => applyEmojiSlots(text, picks))
    .slice(0, count);
}
