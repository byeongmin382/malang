import {
  clampEmojiLevel,
  clampRewriteLevel,
  type EmojiLevel,
  type RewriteLevel,
  type StyleId,
} from "./prompts";

type MockPattern = {
  test: (text: string) => boolean;
  soft: string[];
};

const PATTERNS: MockPattern[] = [
  {
    test: (t) => /사랑해|사랑해요|사랑한다/.test(t),
    soft: ["사랑해", "많이 사랑해", "사랑해요, 정말요"],
  },
  {
    test: (t) => /i love you/i.test(t),
    soft: ["I love you", "I love you so much", "Love you, truly"],
  },
  {
    test: (t) => /밥|먹었|식사/.test(t),
    soft: ["밥 먹었어?", "식사했어? 따뜻하게 챙겨 먹어", "밥은 먹었니?"],
  },
  {
    test: (t) => /did you eat|have you eaten|eaten yet/i.test(t),
    soft: [
      "Did you eat yet?",
      "Have you eaten? Take care of yourself",
      "Did you eat?",
    ],
  },
  {
    test: (t) => /보고\s*싶|보고싶/.test(t),
    soft: ["보고 싶어", "많이 보고 싶어", "네 생각이 나"],
  },
  {
    test: (t) => /miss you|missing you/i.test(t),
    soft: ["I miss you", "Missing you a lot", "I've been thinking of you"],
  },
];

const EMOJI_BANK = ["❤️", "🥰", "💕", "🥺", "✨", "🔥", "💗", "😘"];

function emojiCount(level: EmojiLevel): number {
  return ([0, 1, 2, 3, 5, 8] as const)[level];
}

/** Sprinkle emoji mid-phrase and optionally trailing — not end-only. */
function sprinkleEmoji(
  text: string,
  level: EmojiLevel,
  variant: number,
): string {
  const count = emojiCount(level);
  if (count <= 0) return text;

  const tokens = text.split(/(\s+)/);
  const wordIdx = tokens
    .map((t, i) => (/^\s+$/.test(t) ? -1 : i))
    .filter((i) => i >= 0);

  if (wordIdx.length === 0) {
    return `${text} ${EMOJI_BANK[variant % EMOJI_BANK.length]}`;
  }

  const resultTokens = [...tokens];
  const midSlots = Math.max(1, Math.ceil(count / 2));
  const endSlots = count - midSlots;

  for (let i = 0; i < midSlots; i++) {
    const emoji = EMOJI_BANK[(variant + i) % EMOJI_BANK.length];
    const slot = wordIdx[(variant + i) % wordIdx.length];
    resultTokens[slot] = `${resultTokens[slot]} ${emoji}`;
  }

  let out = resultTokens.join("");
  if (endSlots > 0) {
    const trail: string[] = [];
    for (let i = 0; i < endSlots; i++) {
      trail.push(EMOJI_BANK[(variant + midSlots + i) % EMOJI_BANK.length]);
    }
    out = `${out} ${trail.join("")}`;
  }
  return out;
}

function softVariants(text: string): string[] {
  const trimmed = text.trim();
  return [trimmed, trimmed, `${trimmed}…`];
}

function lightTouch(text: string): string[] {
  const trimmed = text.trim();
  if (/[가-힣]/.test(trimmed)) {
    return [trimmed, `${trimmed}~`, `${trimmed}요`];
  }
  return [trimmed, `${trimmed}~`, trimmed];
}

function rotate<T>(items: T[], seed: number): T[] {
  if (items.length === 0) return items;
  const offset = Math.abs(seed) % items.length;
  return [...items.slice(offset), ...items.slice(0, offset)];
}

function basesForRewrite(
  text: string,
  rewriteLevel: RewriteLevel,
): string[] {
  const trimmed = text.trim();

  if (rewriteLevel <= 0) {
    return [trimmed, trimmed, trimmed];
  }

  if (rewriteLevel === 1) {
    return lightTouch(trimmed);
  }

  if (rewriteLevel === 2) {
    const light = lightTouch(trimmed);
    let soft = softVariants(trimmed);
    for (const pattern of PATTERNS) {
      if (pattern.test(trimmed)) {
        soft = pattern.soft;
        break;
      }
    }
    return [trimmed, light[1] ?? trimmed, soft[0] ?? trimmed];
  }

  let soft = softVariants(trimmed);
  for (const pattern of PATTERNS) {
    if (pattern.test(trimmed)) {
      soft = pattern.soft;
      break;
    }
  }
  return soft;
}

/** Mock rewrites for UI smoke tests without an API key. */
export function mockRewrite(
  text: string,
  _style: StyleId,
  count = 3,
  seed = 0,
  emojiLevel: EmojiLevel | number = 2,
  rewriteLevel: RewriteLevel | number = 3,
): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const emoji = clampEmojiLevel(emojiLevel);
  const rewrite = clampRewriteLevel(rewriteLevel);

  const bases = basesForRewrite(trimmed, rewrite);

  return rotate(bases, seed)
    .slice(0, count)
    .map((line, i) => sprinkleEmoji(line, emoji, seed + i));
}
