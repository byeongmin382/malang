#!/usr/bin/env node
/**
 * Live Gemma prompt smoke tests via local Ollama (Gemma 4 E2B) or OpenRouter.
 *
 * Usage:
 *   # Local Gemma 4 E2B (Ollama — locked-in on-device target):
 *   OPENAI_BASE_URL=http://localhost:11434/v1 OPENAI_MODEL=gemma4:e2b npx tsx scripts/prompt-eval.mjs
 *
 *   # OpenRouter single model or side-by-side compare:
 *   npx tsx scripts/prompt-eval.mjs
 *   npx tsx scripts/prompt-eval.mjs --model=google/gemma-4-26b-a4b-it
 *   npx tsx scripts/prompt-eval.mjs --compare
 *
 * Never prints API keys.
 */
import { readFileSync } from "node:fs";

try {
  const envText = readFileSync(
    new URL("../.env.local", import.meta.url),
    "utf8",
  );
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

const args = process.argv.slice(2);
const compareMode = args.includes("--compare");
const modelArg = args
  .find((a) => a.startsWith("--model="))
  ?.slice("--model=".length)
  .trim();

const baseUrl = (
  process.env.OPENAI_BASE_URL?.trim() || "https://openrouter.ai/api/v1"
).replace(/\/$/, "");

function isLocalUrl(url) {
  try {
    const u = new URL(url);
    return (
      u.hostname === "localhost" ||
      u.hostname === "127.0.0.1" ||
      u.hostname === "::1"
    );
  } catch {
    return false;
  }
}

const isLocal = isLocalUrl(baseUrl);
const apiKey =
  process.env.OPENROUTER_API_KEY?.trim() || process.env.OPENAI_API_KEY?.trim();

if (!apiKey && !isLocal) {
  console.error(
    "Missing OPENROUTER_API_KEY (or OPENAI_API_KEY). Set it in the environment or .env.local — or point OPENAI_BASE_URL at local Ollama/llama.cpp.",
  );
  process.exit(1);
}

const defaultModel = isLocal ? "gemma4:e2b" : "google/gemma-4-26b-a4b-it";
const envModel = process.env.OPENAI_MODEL?.trim() || defaultModel;
const modelsToRun = compareMode
  ? ["google/gemma-3-4b-it", "google/gemma-4-26b-a4b-it"]
  : [modelArg || envModel];

async function loadModules() {
  try {
    const [prompts, emojiSlots, llm] = await Promise.all([
      import("../src/lib/prompts.ts"),
      import("../src/lib/emoji-slots.ts"),
      import("../src/lib/llm.ts"),
    ]);
    return { prompts, emojiSlots, llm };
  } catch {
    return null;
  }
}

function stripEmoji(s) {
  return s
    .replace(/\p{Extended_Pictographic}/gu, "")
    .replace(/[\u200D\uFE0E\uFE0F]/g, "")
    .replace(/\s+([?!…\.。？！,;])/gu, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function countEmojis(s) {
  const matches = s.match(
    /(?:\p{Regional_Indicator}{2}|\p{Extended_Pictographic}(?:[\uFE0E\uFE0F]|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:[\uFE0E\uFE0F]|\p{Emoji_Modifier})?)*)/gu,
  );
  return matches ? matches.length : 0;
}

/** True if some emoji appears before the final punctuation / end (mid-content). */
function hasMidEmoji(s) {
  const trimmed = s.trim();
  const withoutTrail = trimmed
    .replace(
      /(?:[?!…\.。？！;]+)(?:\s*\p{Extended_Pictographic}[\u200D\uFE0F\p{Extended_Pictographic}]*)+$/u,
      (m) => m[0],
    )
    .replace(
      /(?:\s*\p{Extended_Pictographic}[\u200D\uFE0F\p{Extended_Pictographic}]*)+$/u,
      "",
    );
  return /\p{Extended_Pictographic}/u.test(withoutTrail);
}

/** Bad: emoji between a word and sentence-ENDING punctuation (e.g. "먹었어 🥰?"). Continuing commas ("점이 😵‍💫,") are OK. */
function hasEmojiBeforeEndPunct(s) {
  return /\S\s*\p{Extended_Pictographic}\uFE0F?\s*[?!…\.。？！]/u.test(s);
}

/** Bad: emoji floating right AFTER a continuing comma (e.g. "점이, 😵‍💫 비싼"). */
function hasEmojiAfterComma(s) {
  return /,\s*\p{Extended_Pictographic}/u.test(s);
}

function flattenOptions(options) {
  const out = [];
  for (const item of options) {
    if (typeof item === "string") out.push(item);
    else if (Array.isArray(item)) out.push(...flattenOptions(item));
  }
  return out;
}

function parseStringOptions(content) {
  const cleaned = content
    .replace(/```(?:json)?/gi, "")
    .replace(/```/g, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start >= 0 && end > start) {
    try {
      const parsed = JSON.parse(cleaned.slice(start, end + 1));
      if (Array.isArray(parsed.options)) {
        return flattenOptions(parsed.options).filter(
          (x) => typeof x === "string",
        );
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

async function callLlm(
  model,
  system,
  user,
  { temperature = 0.75, applyThinkingDisable },
) {
  const headers = {
    "Content-Type": "application/json",
    "HTTP-Referer": "https://github.com/byeongmin382/malang",
    "X-Title": "Malang prompt-eval",
  };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  const payload = {
    model,
    temperature,
    max_tokens: 1024,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  };

  applyThinkingDisable(payload, model, isLocal);

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`LLM ${res.status}: ${detail.slice(0, 200)}`);
  }
  const data = await res.json();
  const raw = data.choices?.[0]?.message?.content ?? "";
  return typeof raw === "string"
    ? raw
    : Array.isArray(raw)
      ? raw.map((p) => (typeof p?.text === "string" ? p.text : "")).join("")
      : "";
}

const HARD_KO_VENT =
  "근데 예상치 못했던 어려운 점이, 비싼 모델 안 쓰고, 구글 Gemma 3로만 만들고 있는데, 좀 아웃풋이 밤티다 ;;";

const CASES = [
  {
    name: "KO Full rewrite + Spam · Gemma 3 vent (regression)",
    text: HARD_KO_VENT,
    rewriteLevel: 5,
    emojiLevel: 5,
    forbidRegex: /🌧|☔|⛈|☂/u,
    forbidReason: "false rain emoji triggered by '비싼'",
  },
  {
    name: "KO ORIGINAL + Medium · Gemma 3 vent (Step 4 slots)",
    text: HARD_KO_VENT,
    rewriteLevel: 0,
    emojiLevel: 3,
    forbidRegex: /🌧|☔|⛈|☂/u,
    forbidReason: "false rain emoji triggered by '비싼'",
  },
  {
    name: "KO ORIGINAL + Spam · 밥 먹었어? (Step 4 slots)",
    text: "밥 먹었어?",
    rewriteLevel: 0,
    emojiLevel: 5,
  },
  {
    name: "KO ORIGINAL + Medium · 나 집 도착했어 (Step 4 slots)",
    text: "나 집 도착했어",
    rewriteLevel: 0,
    emojiLevel: 3,
  },
  {
    name: "KO Warm + Medium · 보고 싶어",
    text: "보고 싶어",
    rewriteLevel: 3,
    emojiLevel: 3,
  },
  {
    name: "KO Full rewrite + Heavy · 야근 피곤",
    text: "오늘 야근해서 너무 피곤해 그냥 눕고 싶다",
    rewriteLevel: 5,
    emojiLevel: 4,
  },
  {
    name: "EN Warm + Light · Did you eat?",
    text: "Did you eat?",
    rewriteLevel: 3,
    emojiLevel: 2,
    forbidRegex: /[가-힣]/,
    forbidReason: "translated English input into Korean",
  },
];

async function runForModel(model, { prompts, emojiSlots, llm }) {
  const { DEFAULT_SYSTEM_PROMPT, buildSystemPrompt, buildUserMessage } =
    prompts;
  const { parseSlotOptions } = emojiSlots;
  const { applyThinkingDisable } = llm;

  console.log(`\n==============================`);
  console.log(`MODEL: ${model}`);
  console.log(`BASE : ${baseUrl}`);
  console.log(`==============================`);

  let failed = 0;
  for (const c of CASES) {
    const system = buildSystemPrompt(
      DEFAULT_SYSTEM_PROMPT,
      "soft",
      undefined,
      c.emojiLevel,
      c.rewriteLevel,
    );
    const user = buildUserMessage(c.text, 3, c.rewriteLevel, c.emojiLevel);
    process.stdout.write(`\n== ${c.name} ==\n`);

    let rawContent;
    try {
      rawContent = await callLlm(model, system, user, {
        temperature: c.rewriteLevel === 0 ? 0.6 : 0.75,
        applyThinkingDisable,
      });
    } catch (err) {
      console.error("ERROR", err.message);
      failed++;
      continue;
    }

    const options =
      c.rewriteLevel === 0
        ? parseSlotOptions(rawContent, c.text, 3)
        : parseStringOptions(rawContent);

    if (options.length === 0) {
      console.log(`  FAIL parse: empty options. Raw:\n  ${rawContent.slice(0, 260)}`);
      failed++;
      continue;
    }

    for (const [i, opt] of options.entries()) {
      console.log(`  [${i}] ${opt}`);
    }

    const sourceNorm = stripEmoji(c.text);

    if (c.rewriteLevel === 0) {
      for (const opt of options) {
        const got = stripEmoji(opt);
        if (got !== sourceNorm) {
          console.log(
            `  FAIL original lock: expected "${sourceNorm}" got "${got}"`,
          );
          failed++;
        }
      }
      console.log("  ok original lock guaranteed (slot splice)");
    }

    if (c.rewriteLevel >= 4) {
      const allVerbatim = options.every((opt) => stripEmoji(opt) === sourceNorm);
      if (allVerbatim) {
        console.log(
          "  FAIL rewrite strength: Full/Expressive rewrite copied wording verbatim",
        );
        failed++;
      } else {
        console.log("  ok wording actively rewritten");
      }
    }

    if (c.forbidRegex) {
      const bad = options.filter((o) => c.forbidRegex.test(o));
      if (bad.length > 0) {
        console.log(`  FAIL forbidden (${c.forbidReason})`);
        failed++;
      } else {
        console.log(`  ok no ${c.forbidReason}`);
      }
    }

    const wordCount = c.text.trim().split(/\s+/).length;
    if (c.emojiLevel >= 4 || (c.emojiLevel >= 3 && wordCount >= 3)) {
      const midOk = options.some(hasMidEmoji);
      if (!midOk) {
        console.log("  FAIL mid-emoji: all options look end-only");
        failed++;
      } else {
        console.log("  ok mid-emoji present in ≥1 option");
      }
    }

    if (c.emojiLevel === 5) {
      const maxCount = Math.max(...options.map(countEmojis));
      if (maxCount < 5) {
        console.log(`  FAIL spam density: max emoji count was ${maxCount} (< 5)`);
        failed++;
      } else {
        console.log(`  ok spam density (max ${maxCount} emojis)`);
      }
    }

    const badEndPunct = options.filter(hasEmojiBeforeEndPunct);
    if (badEndPunct.length > 0) {
      console.log(
        `  FAIL emoji-before-end-punct: ${badEndPunct.length} option(s) put emoji before sentence-ending punctuation`,
      );
      failed++;
    } else if (c.emojiLevel >= 1) {
      console.log("  ok no emoji before sentence-ending punctuation");
    }

    const badAfterComma = options.filter(hasEmojiAfterComma);
    if (badAfterComma.length > 0) {
      console.log(
        `  FAIL emoji-after-comma: ${badAfterComma.length} option(s) put emoji after continuing comma`,
      );
      failed++;
    } else if (c.text.includes(",") && c.emojiLevel >= 1) {
      console.log("  ok no emoji after continuing comma");
    }
  }

  console.log(`\n[${model}] Done. failures=${failed}`);
  return failed;
}

async function main() {
  const mods = await loadModules();
  if (!mods) {
    console.error("Run with: npx tsx scripts/prompt-eval.mjs");
    process.exit(1);
  }

  let totalFailed = 0;
  for (const model of modelsToRun) {
    totalFailed += await runForModel(model, mods);
  }

  process.exit(totalFailed ? 1 : 0);
}

main();
