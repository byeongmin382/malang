import {
  clampEmojiLevel,
  type EmojiLevel,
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

function emojiTail(level: EmojiLevel, variant: number): string {
  if (level <= 0) return "";
  const countByLevel = [0, 1, 2, 3, 5, 8] as const;
  const count = countByLevel[level];
  const picks: string[] = [];
  for (let i = 0; i < count; i++) {
    picks.push(EMOJI_BANK[(variant + i) % EMOJI_BANK.length]);
  }
  return ` ${picks.join("")}`;
}

function softVariants(text: string): string[] {
  const trimmed = text.trim();
  return [trimmed, trimmed, `${trimmed}…`];
}

function rotate<T>(items: T[], seed: number): T[] {
  if (items.length === 0) return items;
  const offset = Math.abs(seed) % items.length;
  return [...items.slice(offset), ...items.slice(0, offset)];
}

/** Mock rewrites for UI smoke tests without an API key. */
export function mockRewrite(
  text: string,
  _style: StyleId,
  count = 3,
  seed = 0,
  emojiLevel: EmojiLevel | number = 2,
): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const level = clampEmojiLevel(emojiLevel);

  let bases: string[] = softVariants(trimmed);
  for (const pattern of PATTERNS) {
    if (pattern.test(trimmed)) {
      bases = pattern.soft;
      break;
    }
  }

  const decorated = rotate(bases, seed)
    .slice(0, count)
    .map((line, i) => `${line}${emojiTail(level, seed + i)}`);

  return decorated;
}
