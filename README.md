# 말랑 · Malang

**Your words, softened with love.**

Phase 1 playground: free-form text → affectionate rewrite. Prove transformation quality before keyboard / on-device models.

> Phase 1 only — no keyboard, no voice, no on-device inference yet.

## What Phase 1 covers

- Free-form text input → warmer rewrite
- **Model toggle** in the UI (`Gemma 3 4B`, `Gemma 4 26B A4B` free/paid, or `Env / Local` for local **Gemma 4 E2B**)
- Editable system prompt in the UI (sent on every request for fast iteration)
- Soft style (editable style prompt)
- **Rewrite strength** slider (0–5: Original + emoji → Full rewrite)
- **Emoji spam** slider (0–5)
- Multiple rewrite options + **Regenerate**
- Korean + English (+ code-switch); preserve language and intent
- **Mock fallback** when no API key (and non-localhost base URL) is set

## Model strategy (On-device first: Gemma 4 E2B)

Malang's target on-device mobile model is **Gemma 4 E2B** (~0.84 GB RAM text-only on mobile via LiteRT-LM). Because OpenRouter does not host Gemma 4 E2B / E4B yet, the playground provides a **Model** toggle covering both cloud proxies and local E2B:

| UI option | Model / Source | Role |
| --- | --- | --- |
| **Gemma 3 4B** | `google/gemma-3-4b-it` (OpenRouter) | Hosted on-device-size proxy |
| **Gemma 4 26B A4B** (Free) | `google/gemma-4-26b-a4b-it:free` (OpenRouter) | Gemma 4 prompt quality ceiling (free tier, may hit 429) |
| **Gemma 4 26B A4B** (Paid) | `google/gemma-4-26b-a4b-it` (OpenRouter) | Gemma 4 ceiling without `:free` rate limits |
| **Env / Local** | `OPENAI_MODEL` + `OPENAI_BASE_URL` | Local **Gemma 4 E2B** (e.g. Ollama / llama.cpp) or custom env default |

Requests to Gemma 4 automatically send `reasoning: { enabled: false }` so thinking tokens do not slow down or starve the JSON output.

### Running actual Gemma 4 E2B locally (Ollama)

```bash
ollama pull gemma4:e2b
```

Set in `.env.local` (no API key needed for `localhost` / `127.0.0.1`):

```bash
OPENAI_BASE_URL=http://localhost:11434/v1
OPENAI_MODEL=gemma4:e2b
```

Then choose **Env / Local** in the playground UI (or run the eval script below).

## Run locally

```bash
npm install
cp .env.example .env.local
# add OPENROUTER_API_KEY (or point OPENAI_BASE_URL at local Ollama)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Without a key (and on a remote base URL), the UI still works in **mock mode** (deterministic sample rewrites).

### Scripts & prompt eval

| Command | Description |
| --- | --- |
| `npm run dev` | Dev server (Turbopack) |
| `npm run build` | Production build |
| `npm run start` | Serve production build |
| `npm run lint` | ESLint |
| `npx tsx scripts/prompt-eval.mjs` | Run prompt checks against `OPENAI_MODEL` |
| `npx tsx scripts/prompt-eval.mjs --model=google/gemma-4-26b-a4b-it` | Run checks against a specific model |
| `npx tsx scripts/prompt-eval.mjs --compare` | Compare Gemma 3 4B vs Gemma 4 26B A4B (paid) side by side |

## Environment variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `OPENROUTER_API_KEY` | for OpenRouter | — | Preferred — OpenRouter API key |
| `OPENAI_API_KEY` | alias | — | Also accepted (OpenAI-compatible Bearer token) |
| `OPENAI_BASE_URL` | no | `https://openrouter.ai/api/v1` | OpenAI-compatible base URL (`localhost` allows keyless calls) |
| `OPENAI_MODEL` | no | `google/gemma-3-4b-it` | Model id used by **Env / Local** |
| `OPENROUTER_SITE_URL` | no | repo URL | Optional OpenRouter `HTTP-Referer` |
| `OPENROUTER_APP_NAME` | no | `Malang Phase 1` | Optional OpenRouter `X-Title` |

**Never commit keys.** `.env`, `.env.local`, and other `.env.*` files (except `.env.example`) are gitignored.

## API

`POST /api/rewrite`

```json
{
  "text": "Did you eat?",
  "style": "soft",
  "model": "google/gemma-3-4b-it",
  "systemPrompt": "(optional override)",
  "styleSnippet": "(optional Soft style append)",
  "emojiLevel": 2,
  "rewriteLevel": 3,
  "count": 3
}
```

`model` accepts `"env"` or one of the allowlisted Gemma model ids in `src/lib/llm.ts`. `emojiLevel` is `0`–`5` (None → Spam). `rewriteLevel` is `0`–`5` (Original + emoji only → Full rewrite).

## Stack

- Next.js (App Router) + React + TypeScript + Tailwind CSS
- Server route → OpenAI-compatible chat completions (Gemma 3 / Gemma 4)
- Default prompts / presets in `src/lib/prompts.ts`

## License

MIT — see [LICENSE](./LICENSE).
