import type { StyleId } from "./prompts";

type MockPattern = {
  test: (text: string) => boolean;
  variants: Record<StyleId, string[]>;
};

const PATTERNS: MockPattern[] = [
  {
    test: (t) => /사랑해|사랑해요|사랑한다/.test(t),
    variants: {
      soft: ["사랑해 ❤️", "많이 사랑해 🥰", "사랑해요, 정말요 💕"],
      cute: ["사랑해용 🥺💕", "사랑한다규 🥰❤️", "조아해 많이많이 💕"],
      flirty: ["사랑해… 너만 ❤️", "오늘도 너 생각나서 사랑해 🔥💕", "사랑해, 나한테만 🥺❤️"],
      excited: ["사랑해!!! 🥰❤️✨", "진짜진짜 사랑해 💕💕", "사랑해애애 🥺❤️✨"],
    },
  },
  {
    test: (t) => /i love you/i.test(t),
    variants: {
      soft: ["I love you ❤️", "I love you so much 🥰", "Love you, truly 💕"],
      cute: ["I love youuu 🥺💕", "Love you so muchhh 🥰❤️", "I wuv you 💕"],
      flirty: ["I love you… a lot ❤️", "Can't stop loving you 🔥💕", "Love you — only you 🥺❤️"],
      excited: ["I love you!!! 🥰❤️✨", "I love you so so much 💕💕", "Love youuuu!! 🥺❤️✨"],
    },
  },
  {
    test: (t) => /밥|먹었|식사/.test(t),
    variants: {
      soft: ["밥 먹었어? ❤️", "식사했어? 따뜻하게 챙겨 먹어 🥰", "밥은 먹었니? 💕"],
      cute: ["밥 먹었어옹? 🥺💕", "배고프지 않아? 밥 꼭 먹어 🥰", "밥밥 먹었나용? ❤️"],
      flirty: ["밥 먹었어? 나랑 같이 먹을걸 ㅎㅎ 💕", "식사했어? 내가 챙겨주고 싶은데 🥺❤️", "밥 먹었어~ 배고프면 말해 🔥"],
      excited: ["밥 먹었어?! 잘 먹었길 🥰✨", "식사했어어?! 든든하게! 💕", "밥 먹었지?! 배부르게~ ❤️✨"],
    },
  },
  {
    test: (t) => /did you eat|have you eaten|eaten yet/i.test(t),
    variants: {
      soft: ["Did you eat yet? ❤️", "Have you eaten? Take care of yourself 🥰", "Did you eat? 💕"],
      cute: ["Did you eat yet? 🥺💕", "Have you eaten~? Don't skip meals 🥰", "Did you eattt? ❤️"],
      flirty: ["Did you eat? Wish I could feed you 💕", "Have you eaten yet? I'd take care of that 🥺❤️", "Did you eat~? Tell me 🔥"],
      excited: ["Did you eat yet?! 🥰✨", "Have you eaten!! Please say yes 💕", "Did you eattt?! ❤️✨"],
    },
  },
  {
    test: (t) => /보고\s*싶|보고싶/.test(t),
    variants: {
      soft: ["보고 싶어 ❤️", "많이 보고 싶어 🥰", "네 생각이 나 💕"],
      cute: ["보고시퍼 🥺💕", "넘넘 보고싶어 🥰❤️", "보고싶당 💕"],
      flirty: ["보고 싶어… 지금 당장 🔥💕", "보고 싶어, 가까이 오고 싶어 🥺❤️", "너 생각나서 미치겠어 💕"],
      excited: ["보고 싶어!!! 🥰✨", "진짜진짜 보고싶어 💕💕", "보고시퍼어어 🥺❤️✨"],
    },
  },
  {
    test: (t) => /miss you|missing you/i.test(t),
    variants: {
      soft: ["I miss you ❤️", "Missing you a lot 🥰", "I've been thinking of you 💕"],
      cute: ["I miss youuu 🥺💕", "Missing you so muchhh 🥰", "I miss you lots 💕"],
      flirty: ["I miss you… come closer 🔥💕", "Missing you more than I should 🥺❤️", "Can't stop missing you 💕"],
      excited: ["I miss you!!! 🥰✨", "Missing you so so much 💕💕", "I miss youuuu!! 🥺❤️✨"],
    },
  },
];

function decorate(text: string, style: StyleId): string[] {
  const trimmed = text.trim();
  const endings: Record<StyleId, string[]> = {
    soft: [" ❤️", " 🥰", " 💕"],
    cute: [" 🥺💕", " 🥰❤️", " ~ 💕"],
    flirty: [" 💕", " 🥺❤️", " 🔥💕"],
    excited: ["!!! 🥰✨", "!! 💕💕", "!! ❤️✨"],
  };
  const suffixes = endings[style];
  return suffixes.map((suffix, i) => {
    if (i === 1 && style === "cute" && /[a-z]$/i.test(trimmed)) {
      return `${trimmed}uu${suffix}`;
    }
    if (i === 1 && style === "cute" && /[가-힣]$/.test(trimmed)) {
      return `${trimmed}요${suffix}`;
    }
    if (i === 2 && style === "soft") {
      return `${trimmed}…${suffix}`;
    }
    return `${trimmed}${suffix}`;
  });
}

function rotate<T>(items: T[], seed: number): T[] {
  if (items.length === 0) return items;
  const offset = Math.abs(seed) % items.length;
  return [...items.slice(offset), ...items.slice(0, offset)];
}

/** Mock rewrites for UI smoke tests without an API key. Pass seed to vary Regenerate. */
export function mockRewrite(
  text: string,
  style: StyleId,
  count = 3,
  seed = 0,
): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  for (const pattern of PATTERNS) {
    if (pattern.test(trimmed)) {
      const pool = [...pattern.variants[style], ...decorate(trimmed, style)];
      return rotate(pool, seed).slice(0, count);
    }
  }

  return rotate(decorate(trimmed, style), seed).slice(0, count);
}
