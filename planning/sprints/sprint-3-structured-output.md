# Sprint 3: Structured output

**User story:** I get a consistent match report: a score, matching skills, missing skills, red flags and a recommendation.

## Read first
- Gemini structured output: https://ai.google.dev/gemini-api/docs/structured-output
  Find out: how to request JSON (`responseMimeType`, response schema) and what the docs say it does **not** guarantee.
- Zod `safeParse`: https://zod.dev

## Tasks
- [ ] **3-1** Design the `MatchAnalysis` Zod schema together. Keep it to about 6 fields. Example: `score (0–100)`, `matchingSkills[]`, `missingSkills[]`, `redFlags[]`, `recommendation ("apply" | "maybe" | "skip")`, `summary`. *Owner: **You** + Claude*
- [ ] **3-2** Update `prompts/match.ts` to ask for JSON, and turn on Gemini's JSON mode or schema. *Owner: **You***
- [ ] **3-3** `analyzeMatch()`: call → `JSON.parse` → `schema.safeParse`. On failure, retry **once** (try sending the validation error back to the model). If it fails again, throw a typed error with a clear message. *Owner: **You***
- [ ] **3-4** `/api/match` returns the validated object, or a 502 with a clear error. *Owner: **You***
- [ ] **3-5** UI shows the report as cards (score, skills lists, recommendation badge). *Owner: Claude*
- [ ] **3-6** Tests: valid on the first try; invalid JSON then valid on retry; invalid twice gives an error; valid JSON with the wrong shape (for example a score of 150) is rejected. *Owner: **You***

## Acceptance
- Unvalidated model output never reaches the UI
- No more than 2 model calls per analysis
- The Stage 1 plain-text endpoint is replaced (or kept separately, your choice)

## Learning check
- If Gemini has a JSON mode, why do we still validate with Zod?
- What's the cost of the retry?

## NOTES.md prompt
Did the model ever return bad JSON? What did it look like?
