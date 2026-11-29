import { NextResponse } from "next/server";
import { resolveLlmConfig } from "@/lib/llm";
import { mockRewrite } from "@/lib/mock";
import {
  buildSystemPrompt,
  DEFAULT_SYSTEM_PROMPT,
  type StyleId,
  STYLE_PRESETS,
} from "@/lib/prompts";

type RewriteBody = {
  text?: string;
  style?: string;
  systemPrompt?: string;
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
      { error: "style must be soft, cute, flirty, or excited" },
      { status: 400 },
    );
  }

  const systemPrompt =
    typeof body.systemPrompt === "string" && body.systemPrompt.trim()
      ? body.systemPrompt
      : undefined;
  const count = parseCount(body.count);
  const seed =
    typeof body.seed === "number" && Number.isFinite(body.seed)
      ? Math.floor(body.seed)
      : Date.now();

  const { apiKey, baseUrl, model } = resolveLlmConfig();
  if (!apiKey) {
    return NextResponse.json({
      options: mockRewrite(text, styleRaw, count, seed),
      mode: "mock" as const,
      model: null,
    });
  }

  const fullSystem = buildSystemPrompt(
    systemPrompt ?? DEFAULT_SYSTEM_PROMPT,
    styleRaw,
  );

  const userMessage = `Rewrite the message below into ${count} distinct affectionate alternatives.

Return ONLY a JSON object of the form {"options":["...","..."]} with exactly ${count} strings. No markdown fences, no commentary.

Message:
"""
${text}
"""`;

  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  };

  // OpenRouter leaderboard headers (harmless on other OpenAI-compatible hosts)
  if (baseUrl.includes("openrouter.ai")) {
    headers["HTTP-Referer"] =
      process.env.OPENROUTER_SITE_URL?.trim() || "https://github.com/byeongmin382/malang";
    headers["X-Title"] = process.env.OPENROUTER_APP_NAME?.trim() || "Malang Phase 1";
  }

  try {
    // Gemma 3 via OpenRouter may not honor response_format; ask in-prompt and parse robustly.
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model,
        temperature: 0.9,
        max_tokens: 512,
        messages: [
          { role: "system", content: fullSystem },
          { role: "user", content: userMessage },
        ],
      }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error("LLM error", response.status, detail);
      return NextResponse.json({
        options: mockRewrite(text, styleRaw, count, seed),
        mode: "mock" as const,
        model,
        warning: `LLM request failed (${response.status}); using mock fallback.`,
      });
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string | null } }>;
    };
    const content = data.choices?.[0]?.message?.content ?? "";
    const options = parseOptions(content, count);

    if (options.length === 0) {
      return NextResponse.json({
        options: mockRewrite(text, styleRaw, count, seed),
        mode: "mock" as const,
        model,
        warning: "Could not parse model output; using mock fallback.",
      });
    }

    return NextResponse.json({
      options,
      mode: "live" as const,
      model,
    });
  } catch (error) {
    console.error("Rewrite failed", error);
    return NextResponse.json({
      options: mockRewrite(text, styleRaw, count, seed),
      mode: "mock" as const,
      model,
      warning: "LLM unreachable; using mock fallback.",
    });
  }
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
        return parsed.options
          .filter((item): item is string => typeof item === "string")
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, count);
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
