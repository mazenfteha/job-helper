# Sprint 0: Setup (no AI yet)

**Goal:** An empty but working project. Every command in CLAUDE.md runs.

## Tasks
- [x] **S0-1** `git init`, `.gitignore` (includes `.env`, `node_modules`, `.next`). *Owner: Claude*
- [x] **S0-2** Scaffold Next.js (App Router, `src/` dir, TypeScript strict), ESLint, Vitest with one dummy test. *Owner: Claude*
- [x] **S0-3** Create folders: `src/lib/ai/prompts/`, `src/lib/db/`, `evals/cases/`, `evals/raw/`, `data/`, plus an empty `NOTES.md`. *Owner: Claude*
- [x] **S0-4** `.env.example` with `GEMINI_API_KEY`, `GEMINI_MODEL`, `DATABASE_URL`. `src/lib/env.ts` checks these with Zod and fails fast. *Owner: Claude*
- [x] **S0-5** `docker-compose.yml` with Postgres. Check it with `docker compose up -d`. *Owner: Claude* (no tables yet. Those come in Sprint 5.)
- [x] **S0-6** Install `@google/genai` and `zod`. *Owner: Claude*
- [x] **S0-7** Put your CV in `data/cv.md` as plain text. *Owner: **You***
- [x] **S0-8** Get a Gemini API key from Google AI Studio, put it in `.env` (never commit it). *Owner: **You***
- [x] **S0-9** Update the "Commands" section of CLAUDE.md. *Owner: Claude*

## Acceptance
- `npm run dev` shows a page
- `npm test` passes
- `npx tsc --noEmit` and `npm run lint` pass
- `docker compose up -d` starts Postgres
- `git status` doesn't show `.env`

## NOTES.md prompt
Anything confusing about the setup? (Env vars, Docker, Next.js folders?)
