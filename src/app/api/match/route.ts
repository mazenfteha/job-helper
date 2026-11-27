import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { callModel } from "@/lib/ai/client";
import { MATCH_SYSTEM_INSTRUCTION, formatJobInput } from "@/lib/ai/prompts/match";

/**
 * Request body schema: requires a non-empty job description string.
 * Zod validates this before we touch the model, so garbage input
 * never reaches the API.
 */
const matchRequestSchema = z.object({
  jobDescription: z
    .string()
    .min(50, "Job description must be at least 50 characters")
    .max(15000, "Job description is too long (max 15,000 characters)"),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Validate the request body
    const parsed = matchRequestSchema.safeParse(body);
    if (!parsed.success) {
      const errors = parsed.error.issues.map((i) => i.message).join("; ");
      return NextResponse.json({ error: errors }, { status: 400 });
    }

    const userInput = formatJobInput(parsed.data.jobDescription);
    const result = await callModel(MATCH_SYSTEM_INSTRUCTION, userInput);

    return NextResponse.json({ result });
  } catch (error) {
    console.error("[POST /api/match] Error:", error);

    const message =
      error instanceof Error ? error.message : "An unexpected error occurred";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
