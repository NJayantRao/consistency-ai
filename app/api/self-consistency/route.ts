import { NextRequest, NextResponse } from "next/server";
import { LABELS, PROVIDERS } from "@/lib/config";
import { callAllProviders } from "@/lib/providers";
import { synthesize } from "@/lib/synthesize";
import { labelFor } from "@/lib/label";

export const dynamic = "force-dynamic";

const MAX_PROMPT_LENGTH = 600;

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be JSON." },
      { status: 400 },
    );
  }

  const prompt = (body as { prompt?: unknown })?.prompt;
  if (typeof prompt !== "string" || !prompt.trim()) {
    return NextResponse.json(
      { error: "Field 'prompt' is required and must be a non-empty string." },
      { status: 400 },
    );
  }
  if (prompt.length > MAX_PROMPT_LENGTH) {
    return NextResponse.json(
      { error: `Prompt is too long (max ${MAX_PROMPT_LENGTH} characters).` },
      { status: 400 },
    );
  }

  const outcomes = await callAllProviders(prompt.trim(), PROVIDERS);

  const responses = outcomes.map((o) => ({
    provider: o.provider,
    label: labelFor(o.provider),
    model: o.model,
    text: o.text,
    error: o.error,
    latencyMs: o.latencyMs,
  }));

  const successful = outcomes.filter((o) => !o.error);

  if (successful.length === 0) {
    return NextResponse.json(
      {
        prompt,
        responses,
        synthesis: {
          error:
            "All model providers failed, so no synthesis could be produced. Check API keys and try again.",
        },
      },
      { status: 502 },
    );
  }

  const synthesis = await synthesize(prompt.trim(), successful);

  return NextResponse.json({
    prompt,
    responses,
    synthesis: {
      provider: synthesis.provider,
      label: synthesis.provider ? labelFor(synthesis.provider) : undefined,
      model: synthesis.model,
      agreementNote: synthesis.agreementNote,
      finalAnswer: synthesis.finalAnswer,
      error: synthesis.error,
    },
  });
}
