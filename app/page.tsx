"use client";

import { useState, useRef, useCallback } from "react";

type ProviderId = "openai" | "gemini" | "groq";

interface ModelResponse {
  provider: ProviderId;
  label: string;
  model: string;
  text?: string;
  error?: string;
  latencyMs?: number;
}

interface SynthesisPayload {
  provider?: ProviderId;
  label?: string;
  model?: string;
  agreementNote?: string;
  finalAnswer?: string;
  error?: string;
}

interface ApiResult {
  prompt: string;
  responses: ModelResponse[];
  synthesis: SynthesisPayload;
}

const DOT: Record<ProviderId, string> = {
  openai: "var(--openai)",
  gemini: "var(--gemini)",
  groq: "var(--groq)",
};

const EXAMPLES = [
  "Should a small team use microservices or a monolith?",
  "What's the strongest counterargument to universal basic income?",
  "Explain why the sky is blue like I'm a curious adult.",
];

// Belt-and-suspenders: the API already asks models to stay under this limit
// and caps output tokens, but this guarantees the UI never shows more.
const WORD_LIMIT = 400;

function capWords(text?: string) {
  if (!text) return text;
  const words = text.trim().split(/\s+/);
  if (words.length <= WORD_LIMIT) return text;
  return words.slice(0, WORD_LIMIT).join(" ") + "…";
}

export default function Home() {
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ApiResult | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const runQuery = useCallback(async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) {
      setFormError("Type a question first.");
      return;
    }
    setFormError(null);
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch("/api/self-consistency", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: trimmed }),
      });
      const data = await res.json();
      if (!res.ok && !data?.responses) {
        setFormError(data?.error || "Something went wrong. Try again.");
        setLoading(false);
        return;
      }
      setResult(data as ApiResult);
    } catch {
      setFormError(
        "Couldn't reach the server. Check your connection and try again.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runQuery(prompt);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      runQuery(prompt);
    }
  };

  const successCount = result?.responses.filter((r) => r.text).length ?? 0;

  return (
    <div className="flex flex-1 justify-center bg-bg">
      <main className="w-full max-w-4xl px-6 py-16 sm:py-20">
        {/* Header */}
        <header className="mb-12">
          <p
            className="mb-3 text-xs tracking-[0.2em] uppercase text-text-muted"
            style={{ fontFamily: "var(--font-mono)" }}
          >
            Self-Consistency
          </p>
          <h1
            className="text-3xl sm:text-4xl font-medium leading-tight tracking-tight text-text"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Ask once. Hear from three.
            <br />
            Get one distilled answer.
          </h1>
          <p className="mt-4 max-w-xl text-[15px] leading-6 text-text-muted">
            Your question goes to OpenAI, Gemini, and Groq at the same time. A
            final pass compares all three, keeps what holds up, and writes a
            single refined answer.
          </p>
          <div className="mt-5 flex items-center gap-4">
            {(["openai", "gemini", "groq"] as ProviderId[]).map((p) => (
              <span
                key={p}
                className="flex items-center gap-1.5 text-xs text-text-muted"
                style={{ fontFamily: "var(--font-mono)" }}
              >
                <span
                  className="inline-block h-1.5 w-1.5 rounded-full"
                  style={{ background: DOT[p] }}
                />
                {p}
              </span>
            ))}
          </div>
        </header>

        {/* Input */}
        <form onSubmit={onSubmit} className="mb-10">
          <div
            className="rounded-2xl border bg-bg-raised p-1 transition-colors focus-within:border-[var(--gold-line)]"
            style={{ borderColor: "var(--border)" }}
          >
            <textarea
              ref={textareaRef}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Ask a question worth getting three opinions on…"
              rows={3}
              className="w-full resize-none rounded-xl bg-transparent px-4 py-3 text-[15px] leading-6 text-text placeholder:text-text-faint outline-none"
            />
            <div className="flex items-center justify-between px-3 pb-2 pt-1">
              <div className="flex flex-wrap gap-2">
                {EXAMPLES.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => {
                      setPrompt(ex);
                      textareaRef.current?.focus();
                    }}
                    className="hidden sm:inline-block rounded-full border px-3 py-1 text-xs text-text-muted transition-colors hover:text-text hover:border-[var(--border)]"
                    style={{ borderColor: "var(--border-soft)" }}
                  >
                    {ex.length > 42 ? ex.slice(0, 42) + "…" : ex}
                  </button>
                ))}
              </div>
              <button
                type="submit"
                disabled={loading}
                className="shrink-0 rounded-full px-5 py-2 text-sm font-medium text-bg transition-opacity disabled:opacity-60"
                style={{ background: "var(--gold)" }}
              >
                {loading ? "Running…" : "Run"}
              </button>
            </div>
          </div>
          {formError && (
            <p className="mt-2 text-sm" style={{ color: "var(--danger)" }}>
              {formError}
            </p>
          )}
        </form>

        {/* Loading state — horizontal bars, same shape as the real results */}
        {loading && (
          <div className="flex flex-col gap-3 fade-up">
            {(["openai", "gemini", "groq"] as ProviderId[]).map((p) => (
              <div
                key={p}
                className="flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-start sm:gap-5"
                style={{
                  borderColor: "var(--border)",
                  background: "var(--bg-raised)",
                }}
              >
                <div className="flex w-32 shrink-0 items-center gap-2 sm:flex-col sm:items-start sm:gap-1.5">
                  <span
                    className="inline-block h-2 w-2 rounded-full converge-active"
                    style={{ background: DOT[p] }}
                  />
                  <span
                    className="text-xs text-text-muted"
                    style={{ fontFamily: "var(--font-mono)" }}
                  >
                    {p}
                  </span>
                </div>
                <div className="flex-1 space-y-2">
                  <div className="h-2 w-full rounded bg-[var(--border-soft)]" />
                  <div className="h-2 w-11/12 rounded bg-[var(--border-soft)]" />
                  <div className="h-2 w-2/3 rounded bg-[var(--border-soft)]" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Results */}
        {result && (
          <div className="fade-up">
            <div className="flex flex-col gap-3">
              {result.responses.map((r) => (
                <ModelRow key={r.provider} r={r} />
              ))}
            </div>

            <ConvergenceMark active={successCount > 0} />

            <FinalAnswer
              synthesis={result.synthesis}
              responseCount={successCount}
            />
          </div>
        )}

        <footer
          className="mt-20 border-t pt-6"
          style={{ borderColor: "var(--border-soft)" }}
        >
          <p
            className="text-xs text-text-faint"
            style={{ fontFamily: "var(--font-mono)" }}
          >
            Parallel sampling across independent models, then one synthesis
            pass. That&apos;s the whole trick.
          </p>
        </footer>
      </main>
    </div>
  );
}

// A full-width horizontal row: a narrow meta column on the left, text
// filling the rest of the width so it grows sideways like a bar instead of
// stacking into a tall, narrow column.
function ModelRow({ r }: { r: ModelResponse }) {
  const ok = Boolean(r.text);
  return (
    <div
      className="flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-start sm:gap-5"
      style={{ borderColor: "var(--border)", background: "var(--bg-raised)" }}
    >
      <div className="flex w-32 shrink-0 items-center justify-between gap-2 sm:flex-col sm:items-start sm:justify-start sm:gap-1.5">
        <div className="flex items-center gap-2">
          <span
            className="inline-block h-2 w-2 rounded-full"
            style={{ background: DOT[r.provider] }}
          />
          <span className="text-sm font-medium text-text">{r.label}</span>
        </div>
        <p
          className="text-[11px] text-text-faint"
          style={{ fontFamily: "var(--font-mono)" }}
        >
          {r.model}
        </p>
        {ok && r.latencyMs !== undefined && (
          <span
            className="text-[11px] text-text-faint"
            style={{ fontFamily: "var(--font-mono)" }}
          >
            {(r.latencyMs / 1000).toFixed(1)}s
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        {ok ? (
          <p className="whitespace-pre-wrap text-[13.5px] leading-6 text-text-muted">
            {capWords(r.text)}
          </p>
        ) : (
          <p
            className="text-[13px] leading-5"
            style={{ color: "var(--danger)" }}
          >
            {r.error || "No response."}
          </p>
        )}
      </div>
    </div>
  );
}

function ConvergenceMark({ active }: { active: boolean }) {
  return (
    <div className="my-3 flex justify-center" aria-hidden="true">
      <svg
        width="120"
        height="28"
        viewBox="0 0 120 28"
        className={active ? "converge-active" : ""}
      >
        <path
          d="M10 2 L58 20"
          stroke="var(--gold-line)"
          strokeWidth="1.5"
          fill="none"
        />
        <path
          d="M60 2 L60 20"
          stroke="var(--gold-line)"
          strokeWidth="1.5"
          fill="none"
        />
        <path
          d="M110 2 L62 20"
          stroke="var(--gold-line)"
          strokeWidth="1.5"
          fill="none"
        />
        <circle cx="60" cy="23" r="3" fill="var(--gold)" />
      </svg>
    </div>
  );
}

function FinalAnswer({
  synthesis,
  responseCount,
}: {
  synthesis: SynthesisPayload;
  responseCount: number;
}) {
  if (synthesis.error) {
    return (
      <div
        className="rounded-xl border p-5"
        style={{ borderColor: "var(--danger)", background: "var(--bg-raised)" }}
      >
        <p className="text-sm" style={{ color: "var(--danger)" }}>
          {synthesis.error}
        </p>
      </div>
    );
  }

  return (
    <div
      className="rounded-2xl border p-6"
      style={{
        borderColor: "var(--gold-line)",
        background:
          "linear-gradient(180deg, var(--gold-soft), transparent 40%), var(--bg-raised)",
      }}
    >
      <div className="mb-4 flex items-center justify-between">
        <p
          className="text-xs tracking-[0.2em] uppercase"
          style={{ fontFamily: "var(--font-mono)", color: "var(--gold)" }}
        >
          Final Answer
        </p>
        <p
          className="text-[11px] text-text-faint"
          style={{ fontFamily: "var(--font-mono)" }}
        >
          synthesized from {responseCount} response
          {responseCount === 1 ? "" : "s"}
          {synthesis.label ? " \u00b7 " + synthesis.label : ""}
        </p>
      </div>

      {synthesis.agreementNote && (
        <p className="mb-4 text-[13px] italic leading-6 text-text-muted">
          {synthesis.agreementNote}
        </p>
      )}

      <p className="whitespace-pre-wrap text-[15px] leading-7 text-text">
        {capWords(synthesis.finalAnswer)}
      </p>
    </div>
  );
}
