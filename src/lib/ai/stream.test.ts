import { describe, it, expect } from "vitest";
import { createSseStream, type SseEvent } from "./stream";

/**
 * Helper to read all SSE events emitted by a ReadableStream<Uint8Array>.
 */
async function readAllSseEvents(
  stream: ReadableStream<Uint8Array>
): Promise<SseEvent[]> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
  }

  return buffer
    .split("\n\n")
    .filter((frame) => frame.startsWith("data: "))
    .map((frame) => JSON.parse(frame.slice(6)) as SseEvent);
}

describe("createSseStream", () => {
  it("emits delta events for chunks followed by done", async () => {
    async function* fakeChunks() {
      yield { text: "Hello " };
      yield { text: "" };
      yield { text: "world!" };
    }

    const stream = createSseStream(fakeChunks());
    const events = await readAllSseEvents(stream);

    expect(events).toEqual([
      { type: "delta", text: "Hello " },
      { type: "delta", text: "world!" },
      { type: "done" },
    ]);
  });

  it("emits an error event if the source throws partway through", async () => {
    async function* failingChunks() {
      yield { text: "Partial " };
      throw new Error("Connection reset mid-stream");
    }

    const stream = createSseStream(failingChunks());
    const events = await readAllSseEvents(stream);

    expect(events).toEqual([
      { type: "delta", text: "Partial " },
      { type: "error", message: "Connection reset mid-stream" },
    ]);
  });

  it("stops reading when aborted", async () => {
    const controller = new AbortController();
    let yieldedCount = 0;

    async function* slowChunks() {
      yieldedCount++;
      yield { text: "First" };
      controller.abort();
      yieldedCount++;
      yield { text: "Second" };
    }

    const stream = createSseStream(slowChunks(), controller.signal);
    const events = await readAllSseEvents(stream);

    expect(events).toEqual([{ type: "delta", text: "First" }]);
    expect(yieldedCount).toBe(2);
  });
});
