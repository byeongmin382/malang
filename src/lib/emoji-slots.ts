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
      ? `Include at least one mid-sentence index (< ${lastIdx}) AND index ${lastIdx} — never put all emojis only on index ${lastIdx}.`
      : `Place emojis on index 0.`;

  switch (emojiLevel) {
    case 0:
      return "Place 0 emojis.";
    case 1:
      return "Place exactly 1 contextual emoji total (1 entry).";
    case 2:
      return slotCount >= 2
        ? `Place 1–2 contextual emojis total (1–2 entries). You may use a mid-sentence index (< ${lastIdx}) or index ${lastIdx}.`
        : "Place 1–2 contextual emojis on index 0.";
    case 3:
      return `Place 2–4 contextual emojis total across at least 2 different indices. ${spreadHint}`;
    case 4:
      return `Place 4–6 playful, contextual emojis total spread across 2–4 indices (each "e" can hold 1–2 emojis). ${spreadHint}`;
    case 5:
      return `Place 6–9 expressive, contextual emojis total spread across multiple indices (each "e" can hold 1–3 emojis, e.g. mid-sentence phrases + 2–3 at index ${lastIdx}). ${spreadHint}`;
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

/**
 * Parse structured slot-based JSON:
 *   {"options": [[{"i":0,"e":"🍚"},{"i":1,"e":"🥰"}], ...]}
 * Also accepts object maps like {"0":"🍚","1":"🥰"} per option.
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

  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return [];

  let parsed: { options?: unknown };
  try {
    parsed = JSON.parse(cleaned.slice(start, end + 1)) as { options?: unknown };
  } catch {
    return [];
  }

  if (!Array.isArray(parsed.options)) return [];

  const results: string[] = [];
  for (const opt of parsed.options) {
    let picks: EmojiSlotPick[] = [];

    if (Array.isArray(opt)) {
      picks = opt
        .map(normalizePick)
        .filter((p): p is EmojiSlotPick => p !== null);
    } else if (opt && typeof opt === "object") {
      for (const [k, v] of Object.entries(opt as Record<string, unknown>)) {
        const idx = Number(k);
        if (Number.isFinite(idx) && typeof v === "string") {
          const clean = sanitizeEmojiOnly(v);
          if (clean) picks.push({ i: idx, e: clean });
        }
      }
    }

    if (picks.length > 0) {
      results.push(applyEmojiSlots(text, picks));
    }
  }

  return results.slice(0, count);
}
