import OpenAI from "openai";
import { GoogleGenAI } from "@google/genai";
import Groq from "groq-sdk";
import { MAX_OUTPUT_TOKENS, MODELS, TIMEOUT_MS, WORD_LIMIT } from "./config";

function withTimeout(promise: Promise<string>, ms: number, label: string) {
  return Promise.race([
    promise,
    new Promise<string>((_, reject) =>
      setTimeout(
        () => reject(new Error(label + " timed out after " + ms + "ms")),
        ms,
      ),
    ),
  ]);
}

function withLengthLimit(prompt: string) {
  return `${prompt}\n\nKeep your answer under ${WORD_LIMIT} words. Be concise and precise — no filler, no repetition.`;
}

async function callOpenAI(prompt: string) {
  if (!process.env.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY is not set");
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const completion = await client.chat.completions.create({
    model: MODELS.openai,
    messages: [{ role: "user", content: withLengthLimit(prompt) }],
    max_completion_tokens: MAX_OUTPUT_TOKENS,
  });
  const text = completion.choices[0]?.message?.content;
  if (!text) throw new Error("Empty response from OpenAI");
  return text;
}

async function callGemini(prompt: string) {
  if (!process.env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY is not set");
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const response = await ai.models.generateContent({
    model: MODELS.gemini,
    contents: withLengthLimit(prompt),
    config: { maxOutputTokens: MAX_OUTPUT_TOKENS },
  });
  if (!response.text) throw new Error("Empty response from Gemini");
  return response.text;
}

async function callGroq(prompt: string) {
  if (!process.env.GROQ_API_KEY) throw new Error("GROQ_API_KEY is not set");
  const client = new Groq({ apiKey: process.env.GROQ_API_KEY });
  const completion = await client.chat.completions.create({
    model: MODELS.groq,
    messages: [{ role: "user", content: withLengthLimit(prompt) }],
    max_completion_tokens: MAX_OUTPUT_TOKENS,
  });
  const text = completion.choices[0]?.message?.content;
  if (!text) throw new Error("Empty response from Groq");
  return text;
}

function modelFor(provider: string) {
  if (provider === "openai") return MODELS.openai;
  if (provider === "gemini") return MODELS.gemini;
  return MODELS.groq;
}

function callFor(provider: string, prompt: string) {
  if (provider === "openai") return callOpenAI(prompt);
  if (provider === "gemini") return callGemini(prompt);
  return callGroq(prompt);
}

export async function callProvider(provider: string, prompt: string) {
  const started = Date.now();
  const model = modelFor(provider);

  try {
    const text = await withTimeout(
      callFor(provider, prompt),
      TIMEOUT_MS,
      provider,
    );
    return {
      provider,
      model,
      text,
      latencyMs: Date.now() - started,
      error: undefined as string | undefined,
    };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return {
      provider,
      model,
      text: undefined as string | undefined,
      latencyMs: undefined as number | undefined,
      error: message,
    };
  }
}

export async function callAllProviders(prompt: string, providers: string[]) {
  return Promise.all(providers.map((p) => callProvider(p, prompt)));
}
