# Job Helper: Backlog

**Product goal:** Paste a job description and get an honest, structured comparison with my CV. Then chat about the job and save or search jobs.
**Real goal:** Learn the basics of building AI features. At the end I can explain every AI piece without looking at the code.

## Decisions
| Topic | Choice | Notes |
|---|---|---|
| AI provider | **Google Gemini** | Official SDK `@google/genai`. Model name comes from the env var `GEMINI_MODEL` (use a cheap "Flash" model while learning). |
| Database | **Postgres in Docker** | `docker-compose.yml` with one `postgres` service |
| ORM | **Drizzle** | `drizzle-kit` for migrations |
| Tests | Vitest | |

Gemini docs hub: https://ai.google.dev/gemini-api/docs. Each sprint file links the exact page to read.
Always check the docs before writing provider code. SDK details change.

## Who does what
- **You (Developer):** core AI logic: model call, streaming, structured output, tool loop, eval runner, safeguards.
- **Claude (PO, reviewer):** boilerplate (setup, config, DB, UI, test scaffolding), plans, code review.

## Sprints
| Sprint | Theme | File | Status |
|---|---|---|---|
| 0 | Setup (no AI) | [sprint-0-setup.md](sprints/sprint-0-setup.md) | ◐ Nearly done (CV + commit left) |
| 1 | First model call | [sprint-1-model-call.md](sprints/sprint-1-model-call.md) | ☐ |
| 2 | Streaming chat | [sprint-2-streaming.md](sprints/sprint-2-streaming.md) | ☐ |
| 3 | Structured output | [sprint-3-structured-output.md](sprints/sprint-3-structured-output.md) | ☐ |
| 4 | Evals | [sprint-4-evals.md](sprints/sprint-4-evals.md) | ☐ |
| 5 | Tool calling | [sprint-5-tool-calling.md](sprints/sprint-5-tool-calling.md) | ☐ |
| 6 | Safeguards | [sprint-6-safeguards.md](sprints/sprint-6-safeguards.md) | ☐ |

## Ongoing task (runs in parallel)
- [ ] Collect 20 real job postings into `evals/raw/` (5 by the end of Sprint 2, 20 before Sprint 4)

## Definition of done (every sprint)
1. It runs end to end.
2. It has at least one test (or evals, from Sprint 4 on).
3. I can explain how it works without looking at the code.
4. `NOTES.md` has a line on what broke and what I learned.
5. It's committed.

## Risks
| Risk | Mitigation |
|---|---|
| Prompt injection from job text | Mark job text as untrusted in prompts (S1). Adversarial eval cases (S4). Tools can't be triggered by job text (S5). |
| Scope creep (RAG, auth, deploy) | Out of scope. Write ideas under "Later" below and move on. |
| Evals slip because collecting data is boring | Collection starts in Sprint 0 |
| Retries stacking (validation retry × network retry) | Explicit task in S6 |

## Later (parking lot, not now)
- (add ideas here instead of building them)
