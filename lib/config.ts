export const PROVIDERS = ["openai", "gemini", "groq"];

export const LABELS = {
  openai: "OpenAI",
  gemini: "Gemini",
  groq: "Groq",
};

export const MODELS = {
  openai: process.env.OPENAI_MODEL || "gpt-4o-mini",
  gemini: process.env.GEMINI_MODEL || "gemini-3.5-flash",
  groq: process.env.GROQ_MODEL || "openai/gpt-oss-120b",
};

export const EVALUATOR_PROVIDER = process.env.EVALUATOR_PROVIDER || "openai";

export const TIMEOUT_MS = Number(process.env.MODEL_TIMEOUT_MS) || 45000;

export const WORD_LIMIT = Number(process.env.WORD_LIMIT) || 400;

export const MAX_OUTPUT_TOKENS = Number(process.env.MAX_OUTPUT_TOKENS) || 650;
