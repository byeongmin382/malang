#!/usr/bin/env node
/**
 * Live Gemma 3 prompt smoke tests via OpenRouter.
 * Usage: OPENROUTER_API_KEY=... node scripts/prompt-eval.mjs
 * Never prints the API key.
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

try {
  const envText = readFileSync(new URL("../.env.local", import.meta.url), "utf8");
  for (const line of envText.split("\n")) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    const [, key, raw] = m;
    if (process.env[key]) continue;
    process.env[key] = raw.replace(/^["']|["']$/g, "");
  }
} catch {
  // optional
}

const apiKey =
  process.env.OPENROUTER_API_KEY?.trim() || process.env.OPENAI_API_KEY?.trim();
if (!apiKey) {
  console.error(
    "Missing OPENROUTER_API_KEY (or OPENAI_API_KEY). Set it in the environment or .env.local — do not paste into chat.",
  );
  process.exit(1);
}

const baseUrl = (
  process.env.OPENAI_BASE_URL?.trim() || "https://openrouter.ai/api/v1"
).replace(/\/$/, "");
const model = process.env.OPENAI_MODEL?.trim() || "google/gemma-3-4b-it";

const require = createRequire(import.meta.url);

async function loadPrompts() {
  try {
    return await import("../src/lib/prompts.ts");
  } catch {
    return null;
  }
}

function stripEmoji(s) {
  return s
    .replace(/\p{Extended_Pictographic}/gu, "")
    .replace(/\uFE0F/g, "")
    .replace(/\s+([?!…\.。？！])/gu, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/** True if some emoji appears before the final punctuation / end (mid-content). */
function hasMidEmoji(s) {
  const trimmed = s.trim();
  const withoutTrail = trimmed
    .replace(/(?:[?!…\.。？！])(?:\s*\p{Extended_Pictographic}\uFE0F?)+$/u, (m) =>
      m[0],
    )
    .replace(/(?:\s*\p{Extended_Pictographic}\uFE0F?)+$/u, "");
  return /\p{Extended_Pictographic}/u.test(withoutTrail);
}

/** Bad: emoji between a word character and punctuation. */
function hasEmojiBeforePunct(s) {
  return /[^\s?!…\.。？！]\s*\p{Extended_Pictographic}/u.test(s) &&
    /\p{Extended_Pictographic}\uFE0F?\s*[?!…\.。？！]/u.test(s);
}

function flattenOptions(options) {
  const out = [];
  for (const item of options) {
    if (typeof item === "string") out.push(item);
    else if (Array.isArray(item)) out.push(...flattenOptions(item));
  }
  return out;
}

async function callLlm(system, user, { temperature = 0.9 } = {}) {
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://github.com/byeongmin382/malang",
      "X-Title": "Malang prompt-eval",
    },
    body: JSON.stringify({
      model,
      temperature,
      max_tokens: 512,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`LLM ${res.status}: ${detail.slice(0, 200)}`);
  }
  const data = await res.json();
  const content = data.choices?.[0]?.message?.content ?? "";
  const cleaned = content.replace(/```(?:json)?/gi, "").replace(/```/g, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start >= 0 && end > start) {
    try {
      const parsed = JSON.parse(cleaned.slice(start, end + 1));
      if (Array.isArray(parsed.options)) {
        return flattenOptions(parsed.options).filter((x) => typeof x === "string");
      }
    } catch {
      // fall through
    }
  }
  return cleaned
    .split("\n")
    .map((l) => l.replace(/^\s*[-*\d.)]+\s*/, "").trim())
    .filter(Boolean)
    .slice(0, 3);
}

async function main() {
  const prompts = await loadPrompts();
  if (!prompts) {
    console.error("Run with: npx tsx scripts/prompt-eval.mjs");
    process.exit(1);
  }

  const { DEFAULT_SYSTEM_PROMPT, buildSystemPrompt, buildUserMessage } =
    prompts;

  const cases = [
    {
      name: "KO ORIGINAL spam · 밥",
      text: "밥 먹었어?",
      rewriteLevel: 0,
      emojiLevel: 5,
      expectTopical: /[🍚🍽️😋]/u,
      topicalLabel: "food",
    },
    {
      name: "KO ORIGINAL medium · 보고싶어",
      text: "보고 싶어",
      rewriteLevel: 0,
      emojiLevel: 3,
      expectTopical: /[🥺💭💫❤️💕]/u,
      topicalLabel: "miss",
    },
    {
      name: "KO ORIGINAL spam · 비",
      text: "오늘 비 오네",
      rewriteLevel: 0,
      emojiLevel: 5,
      expectTopical: /[🌧️☔❄️]/u,
      topicalLabel: "weather",
    },
    {
      name: "KO ORIGINAL medium · 집",
      text: "나 집 도착했어",
      rewriteLevel: 0,
      emojiLevel: 3,
      expectTopical: /[🏠🚪🧸]/u,
      topicalLabel: "home",
    },
    {
      name: "KO ORIGINAL spam · 잘자",
      text: "잘자 내일 봐",
      rewriteLevel: 0,
      emojiLevel: 5,
      expectTopical: /[😴🌙💤]/u,
      topicalLabel: "sleep",
    },
    {
      name: "KO ORIGINAL medium · 커피",
      text: "커피 마실래?",
      rewriteLevel: 0,
      emojiLevel: 3,
      expectTopical: /[☕🧋🥤]/u,
      topicalLabel: "drink",
    },
    {
      name: "KO ORIGINAL spam · 생일",
      text: "생일 축하해!",
      rewriteLevel: 0,
      emojiLevel: 5,
      expectTopical: /[🎂🎉🥳]/u,
      topicalLabel: "celebration",
    },
    {
      name: "KO Warm medium · 보고싶어",
      text: "보고 싶어",
      rewriteLevel: 3,
      emojiLevel: 3,
      expectTopical: /[🥺💭💫❤️💕]/u,
      topicalLabel: "miss",
    },
  ];

  let failed = 0;
  for (const c of cases) {
    const system = buildSystemPrompt(
      DEFAULT_SYSTEM_PROMPT,
      "soft",
      undefined,
      c.emojiLevel,
      c.rewriteLevel,
    );
    const user = buildUserMessage(c.text, 3, c.rewriteLevel, c.emojiLevel);
    process.stdout.write(`\n== ${c.name} ==\n`);
    let options;
    try {
      options = await callLlm(system, user, {
        temperature: c.rewriteLevel === 0 ? 0.4 : 0.9,
      });
    } catch (err) {
      console.error("ERROR", err.message);
      failed++;
      continue;
    }
    for (const [i, opt] of options.entries()) {
      console.log(`  [${i}] ${opt}`);
    }

    if (c.rewriteLevel === 0) {
      const sourceNorm = stripEmoji(c.text);
      for (const opt of options) {
        const got = stripEmoji(opt);
        if (got !== sourceNorm) {
          console.log(
            `  FAIL original lock: expected "${sourceNorm}" got "${got}"`,
          );
          failed++;
        }
      }
      const srcPunct = (c.text.match(/[?!…\.。？！]+$/u) || [""])[0];
      if (srcPunct) {
        for (const opt of options) {
          const stripped = stripEmoji(opt);
          if (!stripped.endsWith(srcPunct)) {
            console.log(
              `  FAIL punct lock: option lost trailing "${srcPunct}" → "${stripped}"`,
            );
            failed++;
          }
        }
      }
    }

    if (c.emojiLevel >= 2) {
      const midOk = options.some(hasMidEmoji);
      if (!midOk) {
        console.log("  FAIL mid-emoji: all options look end-only");
        failed++;
      } else {
        console.log("  ok mid-emoji present in ≥1 option");
      }
    }

    const badPunct = options.filter(hasEmojiBeforePunct);
    if (badPunct.length > 0) {
      console.log(
        `  FAIL emoji-before-punct: ${badPunct.length} option(s) insert emoji between word and punctuation`,
      );
      failed++;
    } else if (c.emojiLevel >= 1) {
      console.log("  ok no emoji between word and punctuation");
    }

    if (c.expectTopical && c.emojiLevel >= 2) {
      const topical = options.some((o) => c.expectTopical.test(o));
      if (!topical) {
        console.log(
          `  WARN topical emoji: expected ${c.topicalLabel} emoji in ≥1 option`,
        );
      } else {
        console.log(`  ok topical ${c.topicalLabel} emoji present`);
      }
    }
  }

  console.log(`\nDone. failures=${failed}`);
  process.exit(failed ? 1 : 0);
}

main();
