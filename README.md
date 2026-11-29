# 말랑 · Malang

**Your words, softened with love.**

Phase 1 playground: free-form text → affectionate rewrite. Prove transformation quality before keyboard / on-device models.

> Phase 1 only — no keyboard, no voice, no on-device inference yet.

## What Phase 1 covers

- Free-form text input → warmer rewrite
- Editable system prompt in the UI (sent on every request for fast iteration)
- Soft style (editable style prompt)
- **Rewrite strength** slider (0–5: Original + emoji → Full rewrite)
- **Emoji spam** slider (0–5)
- Multiple rewrite options + **Regenerate**
- Korean + English (+ code-switch); preserve language and intent
- Cloud **Gemma 3** via an OpenAI-compatible API
- **Mock fallback** when no API key is set (layout / smoke tests)

## Model (Gemma 3)

PRD targets Gemma 3 for the eventual app. Phase 1 uses a **hosted Gemma 3** endpoint so prompt/preset iteration matches that family.

| Setting | Default |
| --- | --- |
| Provider | [OpenRouter](https://openrouter.ai) (OpenAI-compatible) |
| Base URL | `https://openrouter.ai/api/v1` |
| Model id | `google/gemma-3-4b-it` (**Gemma 3 4B** IT) |

**Why 4B:** The PRD lists Gemma 3 **1B** and **4B** as on-device candidates. Hosted **4B** is the closest strong match for quality iteration; swap to `google/gemma-3-1b-it` (or 12B/27B) via `OPENAI_MODEL` if you want another size.

Any OpenAI-compatible host that serves Gemma 3 works — set `OPENAI_BASE_URL` + `OPENAI_MODEL` accordingly.

## Run locally

```bash
npm install
cp .env.example .env.local
# optional: add OPENAI_API_KEY (or OPENROUTER_API_KEY) for live Gemma 3
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Without a key, the UI still works in **mock mode** (deterministic sample rewrites).

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Dev server (Turbopack) |
| `npm run build` | Production build |
| `npm run start` | Serve production build |
| `npm run lint` | ESLint |

## Environment variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `OPENROUTER_API_KEY` | for live | — | Preferred — OpenRouter API key |
| `OPENAI_API_KEY` | alias | — | Also accepted (OpenAI-compatible Bearer token) |
| `OPENAI_BASE_URL` | no | `https://openrouter.ai/api/v1` | OpenAI-compatible base URL |
| `OPENAI_MODEL` | no | `google/gemma-3-4b-it` | Model id |
| `OPENROUTER_SITE_URL` | no | repo URL | Optional OpenRouter `HTTP-Referer` |
| `OPENROUTER_APP_NAME` | no | `Malang Phase 1` | Optional OpenRouter `X-Title` |

**Never commit keys.** `.env`, `.env.local`, and other `.env.*` files (except `.env.example`) are gitignored. Put secrets only in `.env.local` for local `npm run dev`, or in [Cursor Secrets](https://cursor.com/dashboard?tab=secrets) for the **published** app — Cursor Secrets are not injected into this cloud agent VM, so local/agent previews stay in mock mode without `.env.local`.

## API

`POST /api/rewrite`

```json
{
  "text": "Did you eat?",
  "style": "soft",
  "systemPrompt": "(optional override)",
  "styleSnippet": "(optional Soft style append)",
  "emojiLevel": 2,
  "rewriteLevel": 3,
  "count": 3
}
```

`emojiLevel` is `0`–`5` (None → Spam). `rewriteLevel` is `0`–`5` (Original + emoji only → Full rewrite). Response includes `options`, `mode`, `model`, `emojiLevel`, and `rewriteLevel` when applicable.

## Stack

- Next.js (App Router) + React + TypeScript + Tailwind CSS
- Server route → OpenAI-compatible chat completions (Gemma 3)
- Default prompts / presets in `src/lib/prompts.ts`

## License

MIT — see [LICENSE](./LICENSE).
