import { z } from "zod";
import { callModel, type CallModelOptions } from "./client";
import { MATCH_SYSTEM_INSTRUCTION, formatJobInput } from "./prompts/match";
import { matchAnalysisSchema, type MatchAnalysis } from "./schemas/match";

/**
 * Typed error thrown when the model fails to return valid structured output
 * even after one retry.
 */
export class ModelOutputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ModelOutputError";
  }
}

export type ModelCaller = (
  systemInstruction: string,
  userText: string,
  options?: CallModelOptions
) => Promise<string>;

type ValidationResult =
  | { ok: true; data: MatchAnalysis }
  | { ok: false; error: string };

function validateMatchOutput(rawText: string): ValidationResult {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Invalid JSON syntax";
    return { ok: false, error: `Invalid JSON: ${msg}` };
  }

  const result = matchAnalysisSchema.safeParse(parsedJson);
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `${i.path.join(".") || "root"}: ${i.message}`)
      .join("; ");
    return { ok: false, error: `Schema validation failed: ${issues}` };
  }

  return { ok: true, data: result.data };
}

/**
 * Runs a structured match analysis with Gemini JSON mode + Zod validation.
 * Retries at most ONCE if JSON parsing or Zod validation fails, sending the
 * validation error back to the model so it can self-correct.
 *
 * @throws ModelOutputError if both attempts produce invalid output.
 */
export async function analyzeMatch(
  jobDescription: string,
  caller: ModelCaller = callModel
): Promise<MatchAnalysis> {
  const options: CallModelOptions = {
    responseMimeType: "application/json",
    responseJsonSchema: z.toJSONSchema(matchAnalysisSchema) as Record<
      string,
      unknown
    >,
  };

  const userInput = formatJobInput(jobDescription);
  const firstRaw = await caller(MATCH_SYSTEM_INSTRUCTION, userInput, options);
  const firstCheck = validateMatchOutput(firstRaw);

  if (firstCheck.ok) {
    return firstCheck.data;
  }

  console.warn("[analyzeMatch] First attempt invalid, retrying once:", {
    error: firstCheck.error,
  });

  const retryInput = `${userInput}

Your previous response was rejected with this validation error:
${firstCheck.error}

Previous invalid output:
${firstRaw}

Fix the issues and return ONLY valid JSON matching the required schema.`;

  const secondRaw = await caller(MATCH_SYSTEM_INSTRUCTION, retryInput, options);
  const secondCheck = validateMatchOutput(secondRaw);

  if (secondCheck.ok) {
    return secondCheck.data;
  }

  throw new ModelOutputError(
    `Model returned invalid match analysis after retry: ${secondCheck.error}`
  );
}
