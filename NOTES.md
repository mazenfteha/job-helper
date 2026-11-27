# Learning notes

One entry per stage: what broke, what surprised me, what I learned.

## Sprint 0: Setup
-

## Sprint 1: First model call

### Task 1-1: Gemini API shape (from docs)

- **Request shape:** You call `ai.models.generateContent({ model, contents, config })`. `model` is the model name (e.g. `gemini-2.5-flash`), `contents` is the user's text (a string), and `config` is an object for settings.
- **System instruction:** Goes inside `config.systemInstruction` — this is where you put the CV and the analysis instructions. It's separate from the user content so the model treats it as persistent context, not as user input.
- **Response shape:** `response.text` gives you the generated text. `response.usageMetadata` has `promptTokenCount`, `candidatesTokenCount`, and `totalTokenCount` — useful for tracking cost.
