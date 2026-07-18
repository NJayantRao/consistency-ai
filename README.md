# Self-Consistency

A UI-based GenAI app that asks the same question to three different AI
providers in parallel, then runs a final synthesis pass that compares all
three answers and writes one distilled response — the self-consistency
technique applied across models instead of across samples from one model.

**Live demo:** _add your deployed URL here after deploying_
**Repo:** _add your public GitHub URL here_

## How it works

1. You type a question into the input box and hit **Run** (or `⌘/Ctrl + Enter`).
2. The app sends that exact same prompt to **OpenAI**, **Google Gemini**, and
   **Groq** at the same time (`Promise.all`, not sequential).
3. Each model's raw answer is shown in its own card, along with which model
   answered, how long it took, or the error if that provider failed.
4. All the successful answers are anonymized (labeled "Candidate A/B/C", no
   model names) and handed to an **evaluator pass** — one more LLM call —
   with instructions to:
   - compare where the candidates agree or disagree,
   - judge each candidate on its own merits rather than just going with the
     majority,
   - and write one final answer that keeps what's correct, fixes what isn't,
     and merges complementary strengths — not a copy-paste of any single
     candidate.
5. The final answer is rendered prominently, with a short note on where the
   models agreed/disagreed and how that was resolved.

If a provider's API key is missing or a call fails/times out, that card shows
the error and the app still synthesizes from whichever models succeeded. If
every provider fails, the app reports that clearly instead of guessing.

## CLI or UI?

**UI-based.** It's a Next.js (App Router) web app with a single page: a
prompt box, three response cards, and a final-answer panel. Dark, minimal,
no accounts, no persistence — one question in, one answer out.

## Models / providers used

| Role | Provider | Default model | Env var to override |
|---|---|---|---|
| Candidate 1 | OpenAI | `gpt-5.5` | `OPENAI_MODEL` |
| Candidate 2 | Google Gemini | `gemini-3.5-flash` | `GEMINI_MODEL` |
| Candidate 3 | Groq | `openai/gpt-oss-120b` | `GROQ_MODEL` |
| Evaluator (synthesis) | configurable, defaults to OpenAI | — | `EVALUATOR_PROVIDER` (`openai` \| `gemini` \| `groq`) |

The evaluator automatically falls back to whichever other provider actually
returned an answer if its first choice failed or has no API key, so the app
degrades gracefully instead of hard-failing.

## Self-consistency flow — implementation details

Classic self-consistency samples the *same* model multiple times and takes
the majority vote. This app adapts the same idea across *different* models:
independent reasoning paths (different training, different weights) stand in
for independent samples, and the evaluator step stands in for the voting/
aggregation step — except instead of a simple majority vote, an LLM reads
all candidates and writes a new, better answer.

Orchestration lives in three files:

- `lib/providers.ts` — one function per provider (`callOpenAI`,
  `callGemini`, `callGroq`), each wrapped with a timeout and normalized to a
  common `{ provider, model, text, latencyMs }` / `{ provider, model, error }`
  shape. `callAllProviders` fires all three concurrently with `Promise.all`
  so one slow model doesn't block the others, and a failure in one provider
  never throws — it's captured and reported per-card.
- `lib/synthesize.ts` — builds the evaluator prompt (anonymizing candidates
  as "Candidate A/B/C"), asks for a fixed `### AGREEMENT` / `### FINAL_ANSWER`
  format so the UI can show the reasoning summary and the answer separately,
  and parses that response defensively (falls back to using the raw text as
  the answer if a model doesn't follow the format exactly).
- `app/api/self-consistency/route.ts` — the route handler: validates the
  request, calls all providers, filters to the successful ones, calls
  `synthesize`, and returns everything (raw candidates + synthesis) as one
  JSON payload.

The frontend (`app/page.tsx`) is a single client component: it POSTs the
prompt, shows a skeleton per model while waiting, then renders the three
candidate cards, a small "convergence" mark, and the final-answer panel.

## Running locally

```bash
npm install
cp .env.example .env.local   # fill in at least one API key
npm run dev
```

Open http://localhost:3000.

### Environment variables

See `.env.example`. At minimum you need one provider key for the app to
return anything; for a real self-consistency comparison you want all three:

```
OPENAI_API_KEY=
GEMINI_API_KEY=
GROQ_API_KEY=
```

## Deploying

Deploy as a standard Next.js app (Vercel is the easiest path — `vercel deploy`
or connect the GitHub repo in the Vercel dashboard). Add the same environment
variables in the project's settings before deploying.

## Tech stack

- Next.js 16 (App Router, Route Handlers)
- TypeScript
- Tailwind CSS v4
- `openai`, `@google/genai`, `groq-sdk` official SDKs
