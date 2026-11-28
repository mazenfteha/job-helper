import { GoogleGenAI } from "@google/genai";
import { getEnv } from "../env";

export interface ChatMessage {
  role: "user" | "model";
  text: string;
}

export type SseEvent =
  | { type: "delta"; text: string }
  | { type: "done" }
  | { type: "error"; message: string };

/**
 * Formats a single event as a Server-Sent Events (SSE) frame.
 * Every frame ends with a blank line (`\n\n`) so the client knows it's complete.
 */
export function formatSseEvent(event: SseEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

/**
 * Converts an async iterable of model chunks into an SSE `ReadableStream`.
 *
 * - Emits `delta` events as text chunks arrive.
 * - Emits a final `done` event when the source finishes cleanly.
 * - Emits an `error` event if the source throws partway through.
 * - Stops reading immediately if `signal` is aborted (client disconnected).
 */
export function createSseStream(
  chunks: AsyncIterable<{ text?: string }>,
  signal?: AbortSignal
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  let cancelled = false;

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const enqueueEvent = (event: SseEvent) => {
        if (cancelled) return;
        controller.enqueue(encoder.encode(formatSseEvent(event)));
      };

      try {
        for await (const chunk of chunks) {
          if (signal?.aborted || cancelled) {
            console.log("[stream] Client aborted, stopping stream");
            break;
          }

          if (chunk.text) {
            enqueueEvent({ type: "delta", text: chunk.text });
          }
        }

        if (!signal?.aborted && !cancelled) {
          enqueueEvent({ type: "done" });
        }
      } catch (err) {
        if (signal?.aborted || cancelled) {
          console.log("[stream] Stream aborted by client");
        } else {
          const message =
            err instanceof Error ? err.message : "Streaming failed";
          enqueueEvent({ type: "error", message });
        }
      } finally {
        try {
          controller.close();
        } catch {
          // Controller may already be closed if cancelled
        }
      }
    },
    cancel() {
      cancelled = true;
      console.log("[stream] Stream cancelled by consumer");
    },
  });
}

/**
 * Calls Gemini `generateContentStream` with multi-turn history and returns
 * an SSE `ReadableStream`.
 */
export async function streamChat(
  systemInstruction: string,
  messages: ChatMessage[],
  signal?: AbortSignal
): Promise<ReadableStream<Uint8Array>> {
  const env = getEnv();
  const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });

  const contents = messages.map((m) => ({
    role: m.role,
    parts: [{ text: m.text }],
  }));

  const responseStream = await ai.models.generateContentStream({
    model: env.GEMINI_MODEL,
    contents,
    config: {
      systemInstruction,
      abortSignal: signal,
    },
  });

  return createSseStream(responseStream, signal);
}
