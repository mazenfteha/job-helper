# Learning notes

One entry per stage: what broke, what surprised me, what I learned.

## Sprint 0: Setup
-

## Sprint 1: First model call

### Task 1-1: Gemini API shape (from docs)

- **Request shape:** You call `ai.models.generateContent({ model, contents, config })`. `model` is the model name (e.g. `gemini-2.5-flash`), `contents` is the user's text (a string), and `config` is an object for settings.
- **System instruction:** Goes inside `config.systemInstruction` — this is where you put the CV and the analysis instructions. It's separate from the user content so the model treats it as persistent context, not as user input.
- **Response shape:** `response.text` gives you the generated text. `response.usageMetadata` has `promptTokenCount`, `candidatesTokenCount`, and `totalTokenCount` — useful for tracking cost.

## Sprint 2: Streaming chat

### Task 2-1: Streaming, Multi-Turn History & SSE (from docs)

- **Stream chunk shape:** `ai.models.generateContentStream(...)` returns an `AsyncGenerator` you iterate with `for await (const chunk of stream)`. Each `chunk.text` holds the next piece of generated text (and the final chunk carries `usageMetadata`).
- **Multi-turn history:** Gemini is stateless—it forgets previous turns unless you pass the full `contents` array each time as `{ role: "user" | "model", parts: [{ text }] }[]`.
- **Server-Sent Events (SSE):** Plain HTTP response with `Content-Type: text/event-stream`. Each event is formatted as `data: <json>\n\n`, read incrementally in the browser via `fetch` + `response.body.getReader()`.

## Sprint 4: Evals

### Task 4-6: Baseline run
- **2026-11-28 | `gemini-3.5-flash-lite` | 13/18 passed (72%)**
  - Strong fits (5/5), weak fits (5/5), and 2/3 adversarial cases passed.
  - Case 16 hit `429 RESOURCE_EXHAUSTED` (15 RPM free-tier limit) because `evals/run.ts` had no delay between cases.
  - All 4 failing borderline cases scored too harshly (15–40 `skip`) because the prompt penalized missing secondary frameworks/years without crediting transferable backend/DB/cloud skills.
