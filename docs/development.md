# 말랑 개발 노트

제품 소개는 [README](../README.md)에 있습니다.

이 문서는 웹 플레이그라운드용입니다. 안드로이드 키보드 빌드와 설치는 [android/README.md](../android/README.md)를 보세요.

# 말랑 · Malang

**Your words, softened with love.**

Phase 1 playground: free-form text → affectionate rewrite. Prove transformation quality before keyboard / on-device models.

> The Android keyboard now lives in `android/`. This page is the web playground only.

## What Phase 1 covers

- Free-form text input → warmer rewrite
- **Locked-in on-device target: Gemma 4 E2B** (run locally via Ollama) + **Model toggle** to compare against OpenRouter Gemma 4 26B A4B & Gemma 3 4B
- **Deterministic word-slot emoji insertion for `ORIGINAL`** (`rewriteLevel === 0`): model picks only slot indices + emojis, code splices them while preserving 100% of original wording and punctuation ergonomics
- Editable system prompt & Soft style prompt in the UI
- **Rewrite strength** slider (0–5: Original + emoji → Full rewrite)
- **Emoji spam** slider (0–5)
- Multiple rewrite options + **Regenerate**
- Korean + English (+ code-switch); preserve sender perspective, language, and intent
- **Mock fallback** when no API key (and non-localhost base URL) is set

## Model strategy (Locked in: Gemma 4 E2B on-device)

Malang targets **Gemma 4 E2B** (~0.84 GB RAM text-only on mobile via LiteRT-LM) for on-device inference.

| UI option | Model / Source | Role |
| --- | --- | --- |
| **Gemma 4 E2B** | `OPENAI_MODEL` + `OPENAI_BASE_URL` (`gemma4:e2b` on localhost Ollama) | Locked-in on-device target |
| **Gemma 4 26B A4B** (Paid) | `google/gemma-4-26b-a4b-it` (OpenRouter) | Hosted Gemma 4 quality ceiling |
| **Gemma 4 26B A4B** (Free) | `google/gemma-4-26b-a4b-it:free` (OpenRouter) | Free tier (may hit 429) |
| **Gemma 3 4B** | `google/gemma-3-4b-it` (OpenRouter) | Legacy baseline |

Requests to Gemma 4 disable thinking tokens automatically (`think: false` + `reasoning_effort: "none"` on localhost Ollama; `reasoning: { enabled: false }` on OpenRouter) so latency stays fast and JSON outputs don't truncate.

### Running Gemma 4 E2B locally (Ollama)

```bash
ollama pull gemma4:e2b
```

Set in `.env.local` (no API key needed for `localhost` / `127.0.0.1`):

```bash
OPENAI_BASE_URL=http://localhost:11434/v1
OPENAI_MODEL=gemma4:e2b
```

Then run `npm run dev` and keep **Gemma 4 E2B** selected in the UI.

## Run locally

```bash
npm install
cp .env.example .env.local
# configure local Ollama (gemma4:e2b) or OPENROUTER_API_KEY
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
| `OPENAI_BASE_URL=http://localhost:11434/v1 OPENAI_MODEL=gemma4:e2b npx tsx scripts/prompt-eval.mjs` | Run prompt checks against local **Gemma 4 E2B** |
| `npx tsx scripts/prompt-eval.mjs --model=google/gemma-4-26b-a4b-it` | Run checks against a specific OpenRouter model |
| `npx tsx scripts/prompt-eval.mjs --compare` | Compare Gemma 3 4B vs Gemma 4 26B A4B (paid) side by side |

## Environment variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `OPENROUTER_API_KEY` | for OpenRouter | — | Preferred — OpenRouter API key |
| `OPENAI_API_KEY` | alias | — | Also accepted (OpenAI-compatible Bearer token) |
| `OPENAI_BASE_URL` | no | `https://openrouter.ai/api/v1` | OpenAI-compatible base URL (`localhost` allows keyless calls) |
| `OPENAI_MODEL` | no | `gemma4:e2b` (local) / `google/gemma-4-26b-a4b-it` (remote) | Model id used by **Gemma 4 E2B** / Env default |
| `OPENROUTER_SITE_URL` | no | repo URL | Optional OpenRouter `HTTP-Referer` |
| `OPENROUTER_APP_NAME` | no | `Malang Phase 1` | Optional OpenRouter `X-Title` |

**Never commit keys.** `.env`, `.env.local`, and other `.env.*` files (except `.env.example`) are gitignored.

## API

`POST /api/rewrite`

```json
{
  "text": "Did you eat?",
  "style": "soft",
  "model": "env",
  "systemPrompt": "(optional override)",
  "styleSnippet": "(optional Soft style append)",
  "emojiLevel": 2,
  "rewriteLevel": 3,
  "count": 3
}
```

`model` accepts `"env"` or one of the allowlisted Gemma model ids in `src/lib/llm.ts`. `emojiLevel` is `0`–`5` (None → Spam). `rewriteLevel` is `0`–`5` (Original + slot-based emoji → Full rewrite).

## Stack

- Next.js (App Router) + React + TypeScript + Tailwind CSS
- Server route → OpenAI-compatible chat completions (Gemma 4 E2B / Gemma 4 26B / Gemma 3 4B)
- Default prompts & slot splicer in `src/lib/prompts.ts` and `src/lib/emoji-slots.ts`

## License

MIT — see [LICENSE](../LICENSE).
