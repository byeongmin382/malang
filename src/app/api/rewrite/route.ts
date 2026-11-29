import { NextResponse } from "next/server";
import { parseSlotOptions } from "@/lib/emoji-slots";
import { applyThinkingDisable, resolveLlmConfig } from "@/lib/llm";
import { mockRewrite } from "@/lib/mock";
import {
  buildSystemPrompt,
  buildUserMessage,
  clampEmojiLevel,
  clampRewriteLevel,
  DEFAULT_SYSTEM_PROMPT,
  type StyleId,
  STYLE_PRESETS,
} from "@/lib/prompts";

type RewriteBody = {
  text?: string;
  style?: string;
  systemPrompt?: string;
  /** Editable style append block (overrides default preset snippet) */
  styleSnippet?: string;
  /** 0–5 emoji intensity (Emoji spam slider) */
  emojiLevel?: number;
  /** 0–5 rewrite strength (Original → Full rewrite) */
  rewriteLevel?: number;
  /** Optional allowlisted model id (or "env" for OPENAI_MODEL default) */
  model?: string;
  count?: number;
  /** Client seed so mock Regenerate can vary without an API key */
  seed?: number;
};

const STYLE_IDS = new Set(STYLE_PRESETS.map((p) => p.id));

function isStyleId(value: string): value is StyleId {
  return STYLE_IDS.has(value as StyleId);
}

function parseCount(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return 3;
  return Math.min(5, Math.max(1, Math.round(n)));
}

export async function POST(request: Request) {
  let body: RewriteBody;
  try {
    body = (await request.json()) as RewriteBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text) {
    return NextResponse.json({ error: "text is required" }, { status: 400 });
  }
  if (text.length > 2000) {
    return NextResponse.json(
      { error: "text must be 2000 characters or fewer" },
      { status: 400 },
    );
  }

  const styleRaw = typeof body.style === "string" ? body.style : "soft";
  if (!isStyleId(styleRaw)) {
    return NextResponse.json(
      { error: "style must be soft" },
      { status: 400 },
    );
  }

  const systemPrompt =
    typeof body.systemPrompt === "string" && body.systemPrompt.trim()
      ? body.systemPrompt
      : undefined;
  const styleSnippet =
    typeof body.styleSnippet === "string" && body.styleSnippet.trim()
      ? body.styleSnippet.trim()
      : undefined;
  if (styleSnippet && styleSnippet.length > 4000) {
    return NextResponse.json(
      { error: "styleSnippet must be 4000 characters or fewer" },
      { status: 400 },
    );
  }
  const emojiLevel = clampEmojiLevel(body.emojiLevel);
  const rewriteLevel = clampRewriteLevel(body.rewriteLevel);
  const count = parseCount(body.count);
  const seed =
    typeof body.seed === "number" && Number.isFinite(body.seed)
      ? Math.floor(body.seed)
      : Date.now();

  const { apiKey, baseUrl, model, isLocal, keySource, canCallLive } =
    resolveLlmConfig(body.model);

  // ORIGINAL + Emoji None requires zero LLM tokens and has one deterministic output.
  if (rewriteLevel === 0 && emojiLevel === 0) {
    return NextResponse.json({
      options: [text],
      mode: canCallLive ? ("live" as const) : ("mock" as const),
      model: canCallLive ? model : null,
      keySource,
      emojiLevel,
      rewriteLevel,
    });
  }

  if (!canCallLive) {
    return NextResponse.json({
      options: mockRewrite(
        text,
        styleRaw,
        count,
        seed,
        emojiLevel,
        rewriteLevel,
      ),
      mode: "mock" as const,
      model: null,
      keySource: null,
      emojiLevel,
      rewriteLevel,
    });
  }

  const fullSystem = buildSystemPrompt(
    systemPrompt ?? DEFAULT_SYSTEM_PROMPT,
    styleRaw,
    styleSnippet,
    emojiLevel,
    rewriteLevel,
  );

  const userMessage = buildUserMessage(text, count, rewriteLevel, emojiLevel);

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (apiKey) {
    headers["Authorization"] = `Bearer ${apiKey}`;
  }

  // OpenRouter leaderboard headers (harmless on other OpenAI-compatible hosts)
  if (baseUrl.includes("openrouter.ai") || keySource === "openrouter") {
    const site =
      (typeof process.env["OPENROUTER_SITE_URL"] === "string"
        ? process.env["OPENROUTER_SITE_URL"].trim()
        : "") || "https://github.com/byeongmin382/malang";
    const title =
      (typeof process.env["OPENROUTER_APP_NAME"] === "string"
        ? process.env["OPENROUTER_APP_NAME"].trim()
        : "") || "Malang Phase 1";
    headers["HTTP-Referer"] = site;
    headers["X-Title"] = title;
  }

  const payload: Record<string, unknown> = {
    model,
    temperature: rewriteLevel === 0 ? 0.6 : 0.75,
    max_tokens: 1024,
    messages: [
      { role: "system", content: fullSystem },
      { role: "user", content: userMessage },
    ],
  };

  if (isLocal) {
    payload.response_format = { type: "json_object" };
  }

  applyThinkingDisable(payload, model, isLocal);

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error("LLM error", response.status, detail);
      return NextResponse.json({
        options: mockRewrite(
          text,
          styleRaw,
          count,
          seed,
          emojiLevel,
          rewriteLevel,
        ),
        mode: "mock" as const,
        model,
        keySource,
        emojiLevel,
        rewriteLevel,
        warning: `LLM request failed (${response.status}) on ${model}; using mock fallback.`,
      });
    }

    const data = (await response.json()) as {
      choices?: Array<{
        message?: {
          content?: string | Array<{ type?: string; text?: string }> | null;
        };
      }>;
    };
    const rawContent = data.choices?.[0]?.message?.content;
    const content = normalizeContent(rawContent);

    const options =
      rewriteLevel === 0
        ? parseSlotOptions(content, text, count)
        : parseOptions(content, count);

    if (options.length === 0) {
      return NextResponse.json({
        options: mockRewrite(
          text,
          styleRaw,
          count,
          seed,
          emojiLevel,
          rewriteLevel,
        ),
        mode: "mock" as const,
        model,
        keySource,
        emojiLevel,
        rewriteLevel,
        warning: "Could not parse model output; using mock fallback.",
      });
    }

    return NextResponse.json({
      options,
      mode: "live" as const,
      model,
      keySource,
      emojiLevel,
      rewriteLevel,
    });
  } catch (error) {
    console.error("Rewrite failed", error);
    return NextResponse.json({
      options: mockRewrite(
        text,
        styleRaw,
        count,
        seed,
        emojiLevel,
        rewriteLevel,
      ),
      mode: "mock" as const,
      model,
      keySource,
      emojiLevel,
      rewriteLevel,
      warning: "LLM unreachable; using mock fallback.",
    });
  }
}

function normalizeContent(
  content: string | Array<{ type?: string; text?: string }> | null | undefined,
): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part?.text === "string" ? part.text : ""))
      .join("")
      .trim();
  }
  return "";
}

function flattenStringOptions(options: unknown[]): string[] {
  const out: string[] = [];
  for (const item of options) {
    if (typeof item === "string") {
      const trimmed = item.trim();
      if (trimmed) out.push(trimmed);
    } else if (Array.isArray(item)) {
      out.push(...flattenStringOptions(item));
    }
  }
  return out;
}

function parseOptions(content: string, count: number): string[] {
  const cleaned = content
    .replace(/```(?:json)?/gi, "")
    .replace(/```/g, "")
    .trim();

  const jsonSlice = extractJsonObject(cleaned);
  if (jsonSlice) {
    try {
      const parsed = JSON.parse(jsonSlice) as { options?: unknown };
      if (Array.isArray(parsed.options)) {
        return flattenStringOptions(parsed.options).slice(0, count);
      }
    } catch {
      // fall through
    }
  }

  return cleaned
    .split("\n")
    .map((line) =>
      line
        .replace(/^\s*[-*\d.)]+\s*/, "")
        .replace(/^["']|["']$/g, "")
        .trim(),
    )
    .filter((line) => line && !line.startsWith("{") && !line.startsWith("}"))
    .slice(0, count);
}

function extractJsonObject(text: string): string | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  return text.slice(start, end + 1);
}
