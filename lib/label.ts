import { LABELS } from "./config";

export function labelFor(provider: string) {
  if (provider === "openai") return LABELS.openai;
  if (provider === "gemini") return LABELS.gemini;
  if (provider === "groq") return LABELS.groq;
  return provider;
}