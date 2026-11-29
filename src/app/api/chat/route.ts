import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { buildChatSystemInstruction } from "@/lib/ai/prompts/chat";
import { createSseStream } from "@/lib/ai/stream";
import { runToolLoop } from "@/lib/ai/toolLoop";

const chatMessageSchema = z.object({
  role: z.enum(["user", "model"]),
  text: z.string().min(1, "Message cannot be empty").max(10000),
});

const chatRequestSchema = z.object({
  jobText: z
    .string()
    .min(50, "Job description must be at least 50 characters")
    .max(15000, "Job description is too long (max 15,000 characters)"),
  messages: z
    .array(chatMessageSchema)
    .min(1, "At least one message is required")
    .max(50, "Conversation history limit reached"),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const parsed = chatRequestSchema.safeParse(body);
    if (!parsed.success) {
      const errors = parsed.error.issues.map((i) => i.message).join("; ");
      return NextResponse.json({ error: errors }, { status: 400 });
    }

    const systemInstruction = buildChatSystemInstruction(parsed.data.jobText);

    // Run the manual tool-calling loop, then emit the final text over our
    // existing SSE stream format so the Chat UI handles it seamlessly.
    const answerText = await runToolLoop(
      systemInstruction,
      parsed.data.messages,
      { signal: request.signal }
    );

    async function* singleChunk() {
      yield { text: answerText };
    }

    const stream = createSseStream(singleChunk(), request.signal);

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    if (request.signal.aborted) {
      console.log("[POST /api/chat] Request aborted by client");
      return new Response(null, { status: 499 });
    }

    console.error("[POST /api/chat] Error:", error);
    const message =
      error instanceof Error ? error.message : "An unexpected error occurred";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
