# Job Helper

An AI integration learning project built step-by-step with Next.js, TypeScript, Google Gemini (`@google/genai`), Zod, and PostgreSQL (Drizzle ORM).

You paste a job description, get a structured CV-to-job match report, ask follow-up questions in chat, and save or search jobs in Postgres.

---

## System Architecture

```text
+-----------------------------------------------------------------------------+
|                              Browser (page.tsx)                             |
|  - Job Description Input (50–15,000 chars)                                  |
|  - Structured Match Report Cards (score, recommendation, skills, red flags) |
|  - Follow-up Chat (reads SSE stream, supports Stop / AbortController)       |
+---------------------+---------------------------------+---------------------+
                      | POST /api/match                 | POST /api/chat
                      v                                 v
+-----------------------------------+   +-------------------------------------+
|    src/app/api/match/route.ts     |   |      src/app/api/chat/route.ts      |
|  - Zod request validation         |   |  - Zod request validation           |
|  - Returns 200 JSON or 502 error  |   |  - Passes request.signal for abort  |
+---------------------+-------------+   +-----------------+-------------------+
                      |                                   |
                      v                                   v
+-----------------------------------+   +-------------------------------------+
|       src/lib/ai/analyze.ts       |   |       src/lib/ai/toolLoop.ts        |
|  - JSON mode + responseJsonSchema |   |  - Manual tool loop (max 5 iters)   |
|  - JSON.parse + Zod safeParse     |   |  - Preserves Gemini thoughtSignature|
|  - Retries ONCE on invalid output |   |  - Sends { error } back on failure  |
+--------+----------------+---------+   +--------+-------------------+--------+
         |                |                      |                   |
         v                v                      v                   v
+----------------+ +--------------+     +----------------+  +-----------------+
| prompts/       | | client.ts    |     | prompts/       |  | tools.ts        |
| match.ts       | | callModel()  |     | chat.ts        |  | save_job        |
| (CV + rules)   | |              |     | (CV + job data)|  | search_saved_   |
+----------------+ +------+-------+     +----------------+  | jobs            |
                          |                                 +--------+--------+
                          |                                          |
                          v                                          v
              +-----------------------+                  +--------------------+
              |   Google Gemini API   |                  | src/lib/db/jobs.ts |
              |   (@google/genai)     |                  | Drizzle ORM + pg   |
              +-----------------------+                  +---------+----------+
                                                                   |
                                                                   v
                                                         +--------------------+
                                                         | Docker PostgreSQL  |
                                                         | (jobs table :5433) |
                                                         +--------------------+

Offline Evaluation (CLI):
  evals/cases/cases.json (18 cases) ---> evals/run.ts ---> analyzeMatch() ---> evals/evaluator.ts
```

---

## Tech Stack

- **Framework:** Next.js (App Router, React, TypeScript strict)
- **AI SDK:** `@google/genai` (no LangChain or agent frameworks)
- **Validation:** `zod` (env vars, API payloads, structured model output, tool arguments)
- **Database:** PostgreSQL 16 (Docker) + `drizzle-orm` + `drizzle-kit` + `pg`
- **Testing & Evals:** Vitest (`npm test`) and `tsx` (`npm run evals`)

---

## Project Structure

```text
data/
  cv.md                        # Plain-text CV (gitignored, loaded by prompts)
evals/
  cases/cases.json             # 18 eval cases (strong, borderline, weak, 3 adversarial)
  evaluator.ts                 # Zod case schema + evaluateCase() grader
  evaluator.test.ts            # Unit tests for eval grading logic
  run.ts                       # Sequential eval runner with 4.2s rate-limit pacing
src/
  app/
    api/
      match/route.ts           # POST /api/match -> MatchAnalysis JSON (or 502)
      chat/route.ts            # POST /api/chat -> SSE stream backed by runToolLoop
    globals.css                # Flat Design CSS tokens & responsive layout
    layout.tsx                 # Plus Jakarta Sans + Geist Mono fonts
    page.tsx                   # Job input, Match Report cards, and Streaming Chat UI
  lib/
    env.ts                     # Zod-validated env config (GEMINI_API_KEY, GEMINI_MODEL, DATABASE_URL)
    ai/
      prompts/
        match.ts               # System prompt + CV + <JOB_DESCRIPTION> delimiters (JSON mode)
        chat.ts                # System prompt + CV + job data + tool-safety rules
      schemas/
        match.ts               # matchAnalysisSchema (6 fields) + MatchAnalysis type
      analyze.ts               # analyzeMatch() with JSON.parse, Zod validation, and 1 retry
      client.ts                # callModel() wrapper around @google/genai + token logging
      stream.ts                # createSseStream() + streamChat() SSE encoder with AbortSignal
      tools.ts                 # save_job & search_saved_jobs declarations + Zod arg validation
      toolLoop.ts              # Manual runToolLoop() capped at MAX_ITERATIONS = 5
    db/
      index.ts                 # Lazy Drizzle + pg Pool client
      schema.ts                # jobs table schema
      jobs.ts                  # saveJob() and searchJobs() (ILIKE, limit 10)
drizzle.config.ts              # Drizzle Kit CLI config (loads .env)
docker-compose.yml             # Postgres 16 container (host 5433 -> container 5432)
```

---

## Sprint Documentation

### Sprint 0 — Setup
- Scaffolded Next.js (App Router, strict TypeScript), ESLint, and Vitest.
- Added [src/lib/env.ts](src/lib/env.ts) to fail fast with Zod if `GEMINI_API_KEY`, `GEMINI_MODEL`, or `DATABASE_URL` are missing.
- Configured Docker PostgreSQL in [docker-compose.yml](docker-compose.yml) and stored the local CV in `data/cv.md` (gitignored).

### Sprint 1 — First Model Call & UI
- Built [src/lib/ai/client.ts](src/lib/ai/client.ts) (`callModel`) wrapping `ai.models.generateContent` and logging `usageMetadata` token counts.
- Separated prompts into [src/lib/ai/prompts/match.ts](src/lib/ai/prompts/match.ts), placing the CV in `systemInstruction` and wrapping untrusted job descriptions in `<JOB_DESCRIPTION>` delimiters.
- Added `POST /api/match` with Zod input validation (`50–15,000` chars) and unit tests mocking `@google/genai` in [src/lib/ai/client.test.ts](src/lib/ai/client.test.ts).
- Redesigned [src/app/page.tsx](src/app/page.tsx) and [src/app/globals.css](src/app/globals.css) with Flat Design tokens, accessible labels, keyboard shortcuts (`Ctrl+Enter`), and loading/error states.

### Sprint 2 — Streaming Chat
- Built [src/lib/ai/stream.ts](src/lib/ai/stream.ts) (`createSseStream` and `streamChat`) to emit typed SSE frames (`delta`, `done`, `error`) and stop reading immediately when `AbortSignal` fires.
- Added [src/lib/ai/prompts/chat.ts](src/lib/ai/prompts/chat.ts) to ground multi-turn follow-up questions on both the CV and job posting.
- Added `POST /api/chat` passing `request.signal` for client disconnect handling, and a streaming Chat UI in [src/app/page.tsx](src/app/page.tsx) using `fetch` + `response.body.getReader()` with partial-frame buffering and a **Stop** button.
- Tested stream chunking, mid-stream errors, and abort cancellation in [src/lib/ai/stream.test.ts](src/lib/ai/stream.test.ts).

### Sprint 3 — Structured Output
- Defined `matchAnalysisSchema` in [src/lib/ai/schemas/match.ts](src/lib/ai/schemas/match.ts): `score` (`0–100`), `recommendation` (`"apply" | "maybe" | "skip"`), `summary`, `matchingSkills[]`, `missingSkills[]`, and `redFlags[]`.
- Enabled Gemini JSON mode (`responseMimeType: "application/json"` + `responseJsonSchema: z.toJSONSchema(...)`).
- Implemented `analyzeMatch()` in [src/lib/ai/analyze.ts](src/lib/ai/analyze.ts): runs `JSON.parse` + `safeParse`, retries **at most once** by feeding the validation error back to the model, and throws `ModelOutputError` (`502` in `/api/match`) if both attempts fail.
- Updated the UI to render a structured Match Report (score bar, recommendation badge, skill chips, red flags).

### Sprint 4 — Evals
- Created [evals/evaluator.ts](evals/evaluator.ts) and 18 cases in [evals/cases/cases.json](evals/cases/cases.json) covering strong fits, borderline fits, weak fits, and 3 adversarial prompt-injection attempts.
- Built [evals/run.ts](evals/run.ts) (`npm run evals`) to run `analyzeMatch()` sequentially with a `4.2s` delay between requests (staying under the 15 RPM free-tier limit) and print pass/fail reasons and overall pass rate.
- Recorded the baseline (`13/18`, 72% on `gemini-3.5-flash-lite`) in [NOTES.md](NOTES.md) and calibrated the prompt's `maybe` band for transferable skills.

### Sprint 5 — Tool Calling
- Added Drizzle ORM + Postgres schema (`jobs` table) in [src/lib/db/schema.ts](src/lib/db/schema.ts), lazy client in [src/lib/db/index.ts](src/lib/db/index.ts), and `saveJob` / `searchJobs` in [src/lib/db/jobs.ts](src/lib/db/jobs.ts).
- Declared `save_job` and `search_saved_jobs` with Zod argument validation and safe `{ error }` returns in [src/lib/ai/tools.ts](src/lib/ai/tools.ts).
- Built the manual tool-calling loop `runToolLoop` in [src/lib/ai/toolLoop.ts](src/lib/ai/toolLoop.ts) (`MAX_ITERATIONS = 5`), preserving `response.candidates[0].content` so Gemini 3.x `thoughtSignature` parts are kept intact across turns.
- Wired `runToolLoop` into `POST /api/chat` and updated [src/lib/ai/prompts/chat.ts](src/lib/ai/prompts/chat.ts) so job description text can never trigger tools on its own.

### Sprint 6 — Cost & Failure Safeguards *(Upcoming)*
- Request timeouts (`AbortController`), network/5xx-only retries (no stacking with Sprint 3 validation retries), and centralized call/cost logging in `src/lib/ai/log.ts`.

---

## Commands

1. **Install dependencies:**
   ```powershell
   npm install
   ```
2. **Configure environment:**
   Copy `.env.example` to `.env` and fill in `GEMINI_API_KEY`, `GEMINI_MODEL`, and `DATABASE_URL` (e.g. `postgres://jobhelper:jobhelper@127.0.0.1:5433/jobhelper`).
3. **Start Postgres & push schema:**
   ```powershell
   docker compose up -d
   npm run db:push
   ```
4. **Run the app:**
   ```powershell
   npm run dev
   ```
5. **Checks & evals:**
   ```powershell
   npm test
   npm run typecheck
   npm run lint
   npm run evals
   ```
