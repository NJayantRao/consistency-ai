import { EVALUATOR_PROVIDER, PROVIDER_LABELS, type ProviderId } from "./config";
import { callProvider, isFailure, type ModelResult } from "./providers";

const AGREEMENT_MARK = "### AGREEMENT";
const ANSWER_MARK = "### FINAL_ANSWER";

const LETTERS = ["A", "B", "C", "D", "E", "F"];

function buildSynthesisPrompt(question: string, candidates: ModelResult[]): string {
  const body = candidates
    .map((c, i) => `Candidate ${LETTERS[i]}:\n${c.text}`)
    .join("\n\n---\n\n");

  return `You are the evaluator step in a self-consistency pipeline. Several independent AI models were each asked the exact same question, without seeing each other's work. You are given the original question and their anonymized candidate answers below.

Your task:
1. Compare the candidates: note where they agree (agreement across independent models is a strong signal of correctness) and where they diverge or contradict each other.
2. Judge each candidate's reasoning, factual accuracy, and completeness on its own merits — do not assume the majority is automatically right.
3. Write ONE final answer that represents the best possible response: correct any errors you find, merge complementary strengths, and resolve contradictions using your own best judgement. Do not simply pick one candidate and repeat it verbatim, and do not refer to "Candidate A/B/C" or name any AI models in the final answer — write it as a direct, self-contained answer to the user.

Original question:
"""
${question}
"""

Candidate answers:
${body}

Respond in exactly this format, with nothing before or after:

${AGREEMENT_MARK}
(2-4 sentences: what the candidates agreed on, where they diverged, and how you resolved it. Plain prose, no markdown headers.)

${ANSWER_MARK}
(the final, polished answer to the user's question)`;
}

export interface SynthesisResult {
  provider: ProviderId;
  model: string;
  agreementNote: string;
  finalAnswer: string;
  raw?: string;
  error?: string;
}

function parseSynthesis(raw: string): { agreementNote: string; finalAnswer: string } {
  const answerIdx = raw.indexOf(ANSWER_MARK);
  if (answerIdx === -1) {
    // Model didn't follow the format — fall back to using the whole thing as the answer.
    return { agreementNote: "", finalAnswer: raw.trim() };
  }
  const agreementIdx = raw.indexOf(AGREEMENT_MARK);
  const agreementNote =
    agreementIdx === -1
      ? ""
      : raw.slice(agreementIdx + AGREEMENT_MARK.length, answerIdx).trim();
  const finalAnswer = raw.slice(answerIdx + ANSWER_MARK.length).trim();
  return { agreementNote, finalAnswer: finalAnswer || raw.trim() };
}

export async function synthesize(
  question: string,
  candidates: ModelResult[],
  preferredProvider: ProviderId = EVALUATOR_PROVIDER
): Promise<SynthesisResult> {
  if (candidates.length === 0) {
    return {
      provider: preferredProvider,
      model: "",
      agreementNote: "",
      finalAnswer: "",
      error: "No successful model responses to synthesize.",
    };
  }

  // Try the preferred evaluator first, then fall back to any provider that
  // actually produced a candidate answer (so we don't depend on a key that's missing).
  const order: ProviderId[] = [
    preferredProvider,
    ...candidates.map((c) => c.provider).filter((p) => p !== preferredProvider),
  ];

  const prompt = buildSynthesisPrompt(question, candidates);
  let lastError = "Synthesis failed";

  for (const provider of order) {
    const outcome = await callProvider(provider, prompt);
    if (!isFailure(outcome)) {
      const { agreementNote, finalAnswer } = parseSynthesis(outcome.text);
      return {
        provider: outcome.provider,
        model: outcome.model,
        agreementNote,
        finalAnswer,
        raw: outcome.text,
      };
    }
    lastError = outcome.error;
  }

  return {
    provider: preferredProvider,
    model: "",
    agreementNote: "",
    finalAnswer: "",
    error: lastError,
  };
}

export { PROVIDER_LABELS };
