# Sprint 2: Streaming chat

**User story:** I can ask follow-up questions about a job and watch the answer appear word by word.

## Read first
- Gemini streaming: https://ai.google.dev/gemini-api/docs/text-generation (streaming section)
- Gemini multi-turn chat: same page (chat section). Find out how conversation history is sent.
- MDN Server-sent events: https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events

## Tasks
- [x] **2-1** Read the docs. Note down: what one stream chunk looks like, and how history (user and model turns) is passed. *Owner: **You***
- [x] **2-2** `src/lib/ai/stream.ts`: take the Gemini stream and produce SSE lines (`data: {...}\n\n`), with a final `done` event and an `error` event on failure. *Owner: **You***
- [x] **2-3** `POST /api/chat`: takes `{ jobText, messages[] }`, returns a `ReadableStream` with `Content-Type: text/event-stream`. *Owner: **You** (Claude reviews)*
- [x] **2-4** Handle the client disconnecting: when the request is aborted, stop reading from Gemini. *Owner: **You***
- [x] **2-5** Chat UI: message list and input, reads the stream with `fetch` plus a reader, and adds text as it arrives. *Owner: Claude*
- [x] **2-6** Tests: the stream helper emits text chunks then `done`, and emits `error` if the source throws partway through. *Owner: **You***

## Acceptance
- Text appears word by word in the browser
- An error mid-stream shows a message in the UI instead of hanging
- Closing the tab stops the model call (check with a log line)
- Chat prompt lives in `prompts/chat.ts`

## Learning check
- Why stream at all? What does the user gain?
- Why does the model "forget" unless you send the history every time?

## Side task
- [ ] 5 job postings collected in `evals/raw/`

## NOTES.md prompt
What was harder: the server side or reading the stream in the browser?
