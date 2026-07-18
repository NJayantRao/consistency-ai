export type ProviderId = "openai" | "gemini" | "groq";

export const PROVIDER_LABELS: Record<ProviderId, string> = {
  openai: "OpenAI",
  gemini: "Gemini",
  groq: "Groq",
};

export const MODELS: Record<ProviderId, string> = {
  openai: process.env.OPENAI_MODEL || "gpt-5.5",
  gemini: process.env.GEMINI_MODEL || "gemini-3.5-flash",
  groq: process.env.GROQ_MODEL || "openai/gpt-oss-120b",
};

// Which model synthesizes the final answer. Falls back to the next
// available provider at request time if this one failed or has no key.
export const EVALUATOR_PROVIDER: ProviderId =
  (process.env.EVALUATOR_PROVIDER as ProviderId) || "openai";

export const REQUEST_TIMEOUT_MS = Number(process.env.MODEL_TIMEOUT_MS) || 45_000;
