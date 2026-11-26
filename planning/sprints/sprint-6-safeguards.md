# Sprint 6: Cost and failure safeguards

**User story:** The app never hangs, never retries in a loop, and I know what each request costs.

## Read first
- Gemini pricing: https://ai.google.dev/gemini-api/docs/pricing (for your model)
- Gemini token counting / usage metadata: https://ai.google.dev/gemini-api/docs/tokens
- SDK docs for how to pass an `AbortSignal` or timeout. **Check this. Don't assume.**

## Tasks
- [ ] **6-1** Timeout on every model call (for example 30 s with `AbortController`). *Owner: **You***
- [ ] **6-2** One retry for network or 5xx or timeout errors only, not for 4xx. *Owner: **You***
- [ ] **6-3** **Retry audit:** make sure the Sprint 3 validation retry and the 6-2 network retry don't stack into 4 calls. Decide the rule and write it in NOTES.md. *Owner: **You***
- [ ] **6-4** `src/lib/ai/log.ts` → `logCall({ model, inputTokens, outputTokens, latencyMs, costUsd })`. Prices go in a small config table, not hard-coded inside the logic. *Owner: **You***
- [ ] **6-5** Every model call goes through one place, so logging and the timeout can't be skipped. *Owner: **You***
- [ ] **6-6** Tests: timeout → retry → clear error; 4xx → no retry; the log entry has every field; the cost calculation is correct. *Owner: **You***
- [ ] **6-7** Final review of the whole codebase against the "AI rules" in CLAUDE.md, run the evals one last time. *Owner: Claude + **You***

## Acceptance
- Every call logs: model, tokens in and out, latency, estimated cost
- A slow Gemini call fails cleanly after the timeout
- Evals still pass at or above the baseline
- All 6 stages are ticked in CLAUDE.md 🎉

## Learning check
- What does one match analysis cost you? One chat with tools?
- Which failure path would hurt most in a real product?

## NOTES.md prompt
Final entry: the 3 most important things you learned across all stages.
