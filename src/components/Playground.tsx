"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { MODEL_OPTIONS, type ModelOptionId } from "@/lib/llm";
import {
  DEFAULT_EMOJI_LEVEL,
  DEFAULT_REWRITE_LEVEL,
  DEFAULT_SYSTEM_PROMPT,
  defaultStyleSnippets,
  EMOJI_LEVELS,
  getEmojiLevelMeta,
  getRewriteLevelMeta,
  getStylePreset,
  REWRITE_LEVELS,
  type EmojiLevel,
  type RewriteLevel,
  type StyleId,
} from "@/lib/prompts";

type RewriteResponse = {
  options?: string[];
  mode?: "live" | "mock";
  model?: string | null;
  keySource?: "openrouter" | "openai" | "local" | null;
  emojiLevel?: number;
  rewriteLevel?: number;
  warning?: string;
  error?: string;
};

const PLACEHOLDERS = [
  "Did you eat?",
  "밥 먹었어?",
  "I miss you",
  "보고 싶어",
  "사랑해. Love you.",
];

const STYLE: StyleId = "soft";

export function Playground() {
  const [text, setText] = useState("");
  const [selectedModel, setSelectedModel] = useState<ModelOptionId>("env");
  const [systemPrompt, setSystemPrompt] = useState(DEFAULT_SYSTEM_PROMPT);
  const [styleSnippets, setStyleSnippets] = useState(defaultStyleSnippets);
  const [emojiLevel, setEmojiLevel] = useState<EmojiLevel>(DEFAULT_EMOJI_LEVEL);
  const [rewriteLevel, setRewriteLevel] = useState<RewriteLevel>(
    DEFAULT_REWRITE_LEVEL,
  );
  const [promptOpen, setPromptOpen] = useState(false);
  const [options, setOptions] = useState<string[]>([]);
  const [mode, setMode] = useState<"live" | "mock" | null>(null);
  const [model, setModel] = useState<string | null>(null);
  const [keySource, setKeySource] = useState<
    "openrouter" | "openai" | "local" | null
  >(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const [entered, setEntered] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [loading, setLoading] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const promptId = useId();
  const stylePromptId = useId();
  const rewriteSliderId = useId();
  const emojiSliderId = useId();

  useEffect(() => {
    const frame = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setPlaceholderIndex((i) => (i + 1) % PLACEHOLDERS.length);
    }, 3200);
    return () => clearInterval(timer);
  }, []);

  async function rewrite(regenerate = false) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    setLoading(true);
    setError(null);
    setWarning(null);
    if (!regenerate) setCopiedIndex(null);

    try {
      const res = await fetch("/api/rewrite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: trimmed,
          style: STYLE,
          model: selectedModel,
          systemPrompt,
          styleSnippet: styleSnippets[STYLE],
          emojiLevel,
          rewriteLevel,
          count: 3,
          seed: Date.now(),
        }),
      });
      const data = (await res.json()) as RewriteResponse;
      if (!res.ok) {
        setError(data.error ?? "Rewrite failed");
        return;
      }
      startTransition(() => {
        setOptions(data.options ?? []);
        setMode(data.mode ?? null);
        setModel(data.model ?? null);
        setKeySource(data.keySource ?? null);
        setWarning(data.warning ?? null);
      });
    } catch {
      setError("Network error — is the dev server running?");
    } finally {
      setLoading(false);
    }
  }

  async function copyOption(value: string, index: number) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedIndex(index);
      window.setTimeout(
        () => setCopiedIndex((c) => (c === index ? null : c)),
        1600,
      );
    } catch {
      setError("Could not copy to clipboard");
    }
  }

  const busy = loading || isPending;
  const activePreset = getStylePreset(STYLE);
  const emojiMeta = getEmojiLevelMeta(emojiLevel);
  const rewriteMeta = getRewriteLevelMeta(rewriteLevel);

  return (
    <div className={`playground ${entered ? "is-entered" : ""}`}>
      <div className="atmosphere" aria-hidden="true">
        <span className="blob blob-a" />
        <span className="blob blob-b" />
        <span className="blob blob-c" />
        <span className="grain" />
      </div>

      <header className="hero">
        <p className="brand" lang="ko">
          말랑
        </p>
        <p className="brand-en">Malang</p>
        <h1 className="tagline">Your words, softened with love.</h1>
        <p className="lede">
          Type a plain message. Malang rewrites it warmer — Korean, English, or
          both — without changing what you meant.
        </p>
      </header>

      <section className="composer" aria-label="Malang converter">
        <label className="field-label" htmlFor="malang-input">
          Your message
        </label>
        <textarea
          id="malang-input"
          ref={textareaRef}
          className="input"
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={PLACEHOLDERS[placeholderIndex]}
          maxLength={2000}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
              e.preventDefault();
              void rewrite(false);
            }
          }}
        />

        <div className="model-picker">
          <span className="field-label">Model</span>
          <div className="model-grid" role="radiogroup" aria-label="LLM model">
            {MODEL_OPTIONS.map((option) => {
              const active = selectedModel === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={`model-btn ${active ? "is-active" : ""}`}
                  onClick={() => setSelectedModel(option.id)}
                >
                  <span className="model-label">{option.label}</span>
                  <span className="model-tag">{option.tag}</span>
                </button>
              );
            })}
          </div>
          <p className="model-note">
            Locked-in on-device target: <strong>Gemma 4 E2B</strong> (run
            locally via Ollama with{" "}
            <code>OPENAI_BASE_URL=http://localhost:11434/v1</code> and{" "}
            <code>OPENAI_MODEL=gemma4:e2b</code>). OpenRouter options let you
            compare against Gemma 4 26B A4B or Gemma 3 4B.
          </p>
        </div>

        <div className="soft-badge" aria-label="Style Soft">
          <span className="soft-badge-label">Soft</span>
          <span className="soft-badge-ko">{activePreset.labelKo}</span>
          <span className="soft-badge-desc">{activePreset.description}</span>
        </div>

        <aside className="style-effect" aria-live="polite">
          <div className="style-effect-header">
            <label className="style-effect-title" htmlFor={stylePromptId}>
              Style prompt · Soft
            </label>
            <button
              type="button"
              className="text-btn"
              onClick={() =>
                setStyleSnippets((prev) => ({
                  ...prev,
                  soft: activePreset.snippet,
                }))
              }
            >
              Reset style
            </button>
          </div>
          <textarea
            id={stylePromptId}
            className="style-prompt-input"
            rows={3}
            value={styleSnippets.soft}
            onChange={(e) =>
              setStyleSnippets((prev) => ({
                ...prev,
                soft: e.target.value,
              }))
            }
            spellCheck={false}
          />
        </aside>

        <div className="control-slider">
          <div className="control-slider-header">
            <label className="field-label" htmlFor={rewriteSliderId}>
              Rewrite strength
            </label>
            <span className="control-slider-value" aria-live="polite">
              {rewriteMeta.label}
            </span>
          </div>
          <div className="control-slider-ends" aria-hidden="true">
            <span>Original + emoji</span>
            <span>Full rewrite</span>
          </div>
          <input
            id={rewriteSliderId}
            className="control-range"
            type="range"
            min={0}
            max={5}
            step={1}
            value={rewriteLevel}
            onChange={(e) =>
              setRewriteLevel(Number(e.target.value) as RewriteLevel)
            }
            aria-valuetext={rewriteMeta.label}
          />
          <div className="control-ticks" aria-hidden="true">
            {REWRITE_LEVELS.map((level) => (
              <button
                key={level.value}
                type="button"
                className={`control-tick ${rewriteLevel === level.value ? "is-active" : ""}`}
                onClick={() => setRewriteLevel(level.value)}
                tabIndex={-1}
              >
                {level.shortLabel}
              </button>
            ))}
          </div>
          <p className="control-guidance-hint">{rewriteMeta.guidance}</p>
        </div>

        <div className="control-slider">
          <div className="control-slider-header">
            <label className="field-label" htmlFor={emojiSliderId}>
              Emoji spam
            </label>
            <span className="control-slider-value" aria-live="polite">
              {emojiMeta.label}
              {emojiMeta.preview ? (
                <span className="control-slider-preview" aria-hidden="true">
                  {" "}
                  {emojiMeta.preview}
                </span>
              ) : (
                <span
                  className="control-slider-preview is-empty"
                  aria-hidden="true"
                >
                  {" "}
                  ·
                </span>
              )}
            </span>
          </div>
          <input
            id={emojiSliderId}
            className="control-range"
            type="range"
            min={0}
            max={5}
            step={1}
            value={emojiLevel}
            onChange={(e) =>
              setEmojiLevel(Number(e.target.value) as EmojiLevel)
            }
            aria-valuetext={emojiMeta.label}
          />
          <div className="control-ticks" aria-hidden="true">
            {EMOJI_LEVELS.map((level) => (
              <button
                key={level.value}
                type="button"
                className={`control-tick ${emojiLevel === level.value ? "is-active" : ""}`}
                onClick={() => setEmojiLevel(level.value)}
                tabIndex={-1}
              >
                {level.shortLabel}
              </button>
            ))}
          </div>
          <p className="control-guidance-hint">{emojiMeta.guidance}</p>
        </div>

        <div className="actions">
          <button
            type="button"
            className="primary"
            disabled={!text.trim() || busy}
            onClick={() => void rewrite(false)}
          >
            <span className={busy && !options.length ? "pulse" : undefined}>
              {busy && !options.length ? "Softening…" : "Malang it"}
            </span>
          </button>
          {options.length > 0 && (
            <button
              type="button"
              className="ghost"
              disabled={busy}
              onClick={() => void rewrite(true)}
            >
              {busy ? "Regenerating…" : "Regenerate"}
            </button>
          )}
        </div>

        <div className="prompt-panel">
          <button
            type="button"
            className="prompt-toggle"
            aria-expanded={promptOpen}
            aria-controls={promptId}
            onClick={() => setPromptOpen((o) => !o)}
          >
            {promptOpen ? "Hide system prompt" : "Edit system prompt"}
          </button>
          {promptOpen && (
            <div id={promptId} className="prompt-body">
              <p className="prompt-hint">
                Base system prompt. Soft style, rewrite strength, emoji
                intensity, and few-shot examples are appended on every rewrite.
              </p>
              <label className="field-label" htmlFor="malang-base-prompt">
                Base system prompt
              </label>
              <textarea
                id="malang-base-prompt"
                className="prompt-input"
                rows={10}
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
                spellCheck={false}
              />
              <button
                type="button"
                className="text-btn"
                onClick={() => setSystemPrompt(DEFAULT_SYSTEM_PROMPT)}
              >
                Reset to default
              </button>
            </div>
          )}
        </div>
      </section>

      {(error || warning || mode) && (
        <div className="status-row" role="status">
          {error && <p className="status error">{error}</p>}
          {!error && warning && <p className="status warn">{warning}</p>}
          {!error && mode === "mock" && !warning && (
            <p className="status muted">
              Mock mode — no API key in this runtime. For local use set{" "}
              <code>OPENROUTER_API_KEY</code> in <code>.env.local</code> (or
              point <code>OPENAI_BASE_URL</code> at local Ollama/llama.cpp).
            </p>
          )}
          {!error && mode === "live" && (
            <p className="status muted">
              Live
              {keySource ? ` · ${keySource}` : ""}
              {" · "}
              {model ?? "Gemma"} · soft ·{" "}
              {rewriteMeta.label.toLowerCase()} · emoji{" "}
              {emojiMeta.label.toLowerCase()}
            </p>
          )}
        </div>
      )}

      {options.length > 0 && (
        <section className="results" aria-label="Rewrite options">
          <h2 className="results-heading">Options</h2>
          <ol className="option-list">
            {options.map((option, index) => (
              <li
                key={`${index}-${option.slice(0, 24)}`}
                className="option"
                style={{ animationDelay: `${index * 80}ms` }}
              >
                <p className="option-text">{option}</p>
                <button
                  type="button"
                  className="copy-btn"
                  onClick={() => void copyOption(option, index)}
                >
                  {copiedIndex === index ? "Copied" : "Copy"}
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}

      <footer className="foot">
        <p>Phase 1 playground · text → Malang · no keyboard, no voice yet</p>
      </footer>
    </div>
  );
}
