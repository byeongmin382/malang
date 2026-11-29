#!/usr/bin/env node
/**
 * Live Gemma prompt smoke tests via OpenRouter or local OpenAI-compatible server (e.g. Ollama).
 *
 * Usage:
 *   npx tsx scripts/prompt-eval.mjs
 *   npx tsx scripts/prompt-eval.mjs --model=google/gemma-4-26b-a4b-it:free
 *   npx tsx scripts/prompt-eval.mjs --compare
 *
 * For local Gemma 4 E2B via Ollama:
 *   OPENAI_BASE_URL=http://localhost:11434/v1 OPENAI_MODEL=gemma4:e2b npx tsx scripts/prompt-eval.mjs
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

const apiKey =
  process.env.OPENROUTER_API_KEY?.trim() || process.env.OPENAI_API_KEY?.trim();

if (!apiKey && !isLocalUrl(baseUrl)) {
  console.error(
    "Missing OPENROUTER_API_KEY (or OPENAI_API_KEY). Set it in the environment or .env.local — or point OPENAI_BASE_URL at local Ollama/llama.cpp.",
  );
  process.exit(1);
}

const envModel = process.env.OPENAI_MODEL?.trim() || "google/gemma-3-4b-it";
const modelsToRun = compareMode
  ? ["google/gemma-3-4b-it", "google/gemma-4-26b-a4b-it:free"]
  : [modelArg || envModel];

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
    .replace(/\s+([?!…\.。？！,;])/gu, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/** True if some emoji appears before the final punctuation / end (mid-content). */
function hasMidEmoji(s) {
  const trimmed = s.trim();
  const withoutTrail = trimmed
    .replace(/(?:[?!…\.。？！;]+)(?:\s*\p{Extended_Pictographic}\uFE0F?)+$/u, (m) =>
      m[0],
    )
    .replace(/(?:\s*\p{Extended_Pictographic}\uFE0F?)+$/u, "");
  return /\p{Extended_Pictographic}/u.test(withoutTrail);
}

/** Bad: emoji between a word character and punctuation (e.g. "해 🥰?"). */
function hasEmojiBeforePunct(s) {
  return /\S\s*\p{Extended_Pictographic}\uFE0F?\s*[?!…\.。？！,]/u.test(s);
}

function flattenOptions(options) {
  const out = [];
  for (const item of options) {
    if (typeof item === "string") out.push(item);
    else if (Array.isArray(item)) out.push(...flattenOptions(item));
  }
  return out;
}

async function callLlm(model, system, user, { temperature = 0.9 } = {}) {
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
    max_tokens: 768,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  };

  if (/gemma-?4/i.test(model)) {
    payload.reasoning = { enabled: false };
  }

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
  const content =
    typeof raw === "string"
      ? raw
      : Array.isArray(raw)
        ? raw.map((p) => (typeof p?.text === "string" ? p.text : "")).join("")
        : "";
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

const HARD_KO_VENT =
  "근데 예상치 못했던 어려운 점이, 비싼 모델 안 쓰고, 구글 Gemma 3로만 만들고 있는데, 좀 아웃풋이 밤티다 ;;";

const CASES = [
  {
    name: "KO Full rewrite + Spam · Gemma 3 vent (regression)",
    text: HARD_KO_VENT,
    rewriteLevel: 5,
    emojiLevel: 5,
    forbidRegex: /[🌧️☔⛈️☂️]/u,
    forbidReason: "false rain emoji triggered by '비싼'",
  },
  {
    name: "KO ORIGINAL + Medium · Gemma 3 vent",
    text: HARD_KO_VENT,
    rewriteLevel: 0,
    emojiLevel: 3,
    forbidRegex: /[🌧️☔⛈️☂️]/u,
    forbidReason: "false rain emoji triggered by '비싼'",
  },
  {
    name: "KO ORIGINAL + Spam · 밥 먹었어?",
    text: "밥 먹었어?",
    rewriteLevel: 0,
    emojiLevel: 5,
  },
  {
    name: "KO ORIGINAL + Medium · 나 집 도착했어",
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
  },
];

async function runForModel(model, prompts) {
  const { DEFAULT_SYSTEM_PROMPT, buildSystemPrompt, buildUserMessage } =
    prompts;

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
    const user = buildUserMessage(c.text, 3, c.rewriteLevel);
    process.stdout.write(`\n== ${c.name} ==\n`);
    let options;
    try {
      options = await callLlm(model, system, user, {
        temperature: c.rewriteLevel === 0 ? 0.5 : 0.9,
      });
    } catch (err) {
      console.error("ERROR", err.message);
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
        console.log(`  FAIL forbidden emoji (${c.forbidReason})`);
        failed++;
      } else {
        console.log(`  ok no ${c.forbidReason}`);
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
  }

  console.log(`\n[${model}] Done. failures=${failed}`);
  return failed;
}

async function main() {
  const prompts = await loadPrompts();
  if (!prompts) {
    console.error("Run with: npx tsx scripts/prompt-eval.mjs");
    process.exit(1);
  }

  let totalFailed = 0;
  for (const model of modelsToRun) {
    totalFailed += await runForModel(model, prompts);
  }

  process.exit(totalFailed ? 1 : 0);
}

main();
