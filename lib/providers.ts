import OpenAI from "openai";
import { GoogleGenAI } from "@google/genai";
import Groq from "groq-sdk";
import { MODELS, REQUEST_TIMEOUT_MS, type ProviderId } from "./config";

export interface ModelResult {
  provider: ProviderId;
  model: string;
  text: string;
  latencyMs: number;
}

export interface ModelFailure {
  provider: ProviderId;
  model: string;
  error: string;
}

export type ModelOutcome = ModelResult | ModelFailure;

export function isFailure(r: ModelOutcome): r is ModelFailure {
  return "error" in r;
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`${label} timed out after ${ms}ms`)),
      ms
    );
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      }
    );
  });
}

function errMessage(e: unknown): string {
  if (e instanceof Error) return e.message;
  return typeof e === "string" ? e : "Unknown error";
}

async function callOpenAI(prompt: string): Promise<string> {
  if (!process.env.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY is not set");
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const completion = await client.chat.completions.create({
    model: MODELS.openai,
    messages: [{ role: "user", content: prompt }],
  });
  const text = completion.choices[0]?.message?.content;
  if (!text) throw new Error("Empty response from OpenAI");
  return text;
}

async function callGemini(prompt: string): Promise<string> {
  if (!process.env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY is not set");
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const response = await ai.models.generateContent({
    model: MODELS.gemini,
    contents: prompt,
  });
  const text = response.text;
  if (!text) throw new Error("Empty response from Gemini");
  return text;
}

async function callGroq(prompt: string): Promise<string> {
  if (!process.env.GROQ_API_KEY) throw new Error("GROQ_API_KEY is not set");
  const client = new Groq({ apiKey: process.env.GROQ_API_KEY });
  const completion = await client.chat.completions.create({
    model: MODELS.groq,
    messages: [{ role: "user", content: prompt }],
  });
  const text = completion.choices[0]?.message?.content;
  if (!text) throw new Error("Empty response from Groq");
  return text;
}

const CALLERS: Record<ProviderId, (prompt: string) => Promise<string>> = {
  openai: callOpenAI,
  gemini: callGemini,
  groq: callGroq,
};

export async function callProvider(
  provider: ProviderId,
  prompt: string
): Promise<ModelOutcome> {
  const started = Date.now();
  const model = MODELS[provider];
  try {
    const text = await withTimeout(
      CALLERS[provider](prompt),
      REQUEST_TIMEOUT_MS,
      provider
    );
    return { provider, model, text, latencyMs: Date.now() - started };
  } catch (e) {
    return { provider, model, error: errMessage(e) };
  }
}

export async function callAllProviders(
  prompt: string,
  providers: ProviderId[]
): Promise<ModelOutcome[]> {
  return Promise.all(providers.map((p) => callProvider(p, prompt)));
}
