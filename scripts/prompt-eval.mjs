#!/usr/bin/env node
/**
 * Live Gemma 3 prompt smoke tests via OpenRouter.
 * Usage: OPENROUTER_API_KEY=... node scripts/prompt-eval.mjs
 * Never prints the API key.
 */
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";

// Load .env.local if present (without logging values)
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

// Dynamic import of compiled prompts is awkward in plain node; duplicate thin eval cases
// by calling the Next API if running, else call OpenRouter with inlined builders via tsx.
const require = createRequire(import.meta.url);

async function loadPrompts() {
  // Prefer tsx-compiled path via dynamic import of source through next's ts if available
  try {
    const mod = await import("../src/lib/prompts.ts");
    return mod;
  } catch {
    // fall through — run via npx tsx
  }
  return null;
}

function stripEmoji(s) {
  return s
    .replace(/\p{Extended_Pictographic}/gu, "")
    .replace(/\uFE0F/g, "")
    // Ignore spaces introduced next to punctuation when emoji was inserted nearby.
    .replace(/\s+([?!…\.。？！])/gu, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function hasMidEmoji(s) {
  const trimmed = s.trim();
  // Trailer = emoji cluster after final punctuation, or emoji-only suffix after last word+punct.
  const withoutTrail = trimmed
    .replace(/(?:[?!…\.。？！])(?:\s*\p{Extended_Pictographic}\uFE0F?)+$/u, (m) =>
      m[0],
    )
    .replace(/(?:\s*\p{Extended_Pictographic}\uFE0F?)+$/u, "");
  return /\p{Extended_Pictographic}/u.test(withoutTrail);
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
  // Run through tsx if needed
  let prompts = await loadPrompts();
  if (!prompts) {
    console.error("Run with: npx tsx scripts/prompt-eval.mjs");
    process.exit(1);
  }

  const {
    DEFAULT_SYSTEM_PROMPT,
    buildSystemPrompt,
    buildUserMessage,
  } = prompts;

  const cases = [
    {
      name: "ORIGINAL + spam emoji (EN)",
      text: "Did you eat?",
      rewriteLevel: 0,
      emojiLevel: 5,
    },
    {
      name: "ORIGINAL + spam emoji (KO)",
      text: "밥 먹었어?",
      rewriteLevel: 0,
      emojiLevel: 5,
    },
    {
      name: "ORIGINAL + medium emoji mid check",
      text: "I miss you",
      rewriteLevel: 0,
      emojiLevel: 3,
    },
    {
      name: "Warm + medium emoji mid check",
      text: "I miss you",
      rewriteLevel: 3,
      emojiLevel: 3,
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
          console.log(`  FAIL original lock: expected "${sourceNorm}" got "${got}"`);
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
    // Soft check: topical emoji when cues exist (food → rice/meal, etc.)
    if (/밥|eat|food|meal/i.test(c.text) && c.emojiLevel >= 2) {
      const topical = options.some((o) => /[🍚🍽️😋]/u.test(o));
      if (!topical) {
        console.log("  WARN topical emoji: expected a food-related emoji (🍚/🍽️/😋) in ≥1 option");
      } else {
        console.log("  ok topical food emoji present");
      }
    }
    if (/miss|보고/i.test(c.text) && c.emojiLevel >= 2) {
      const topical = options.some((o) => /[🥺💭💫❤️💕]/u.test(o));
      if (topical) console.log("  ok topical miss/affection emoji present");
    }
  }

  console.log(`\nDone. failures=${failed}`);
  process.exit(failed ? 1 : 0);
}

main();
