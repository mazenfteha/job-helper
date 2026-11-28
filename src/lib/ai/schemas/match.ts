import { z } from "zod";

/**
 * Structured output schema for a job-to-CV match analysis.
 * Used both to generate the JSON Schema for Gemini and to validate
 * the parsed response at runtime.
 */
export const matchAnalysisSchema = z.object({
  score: z
    .number()
    .int()
    .min(0)
    .max(100)
    .describe("Honest 0-100 match score comparing the CV to the job."),
  recommendation: z
    .enum(["apply", "maybe", "skip"])
    .describe("Actionable recommendation: apply, maybe, or skip."),
  summary: z
    .string()
    .min(1)
    .describe("Concise 2-4 sentence summary explaining the fit."),
  matchingSkills: z
    .array(z.string())
    .describe("Skills and experiences from the CV that match the job."),
  missingSkills: z
    .array(z.string())
    .describe("Required or preferred skills from the job missing in the CV."),
  redFlags: z
    .array(z.string())
    .describe(
      "Potential concerns, seniority gaps, location/language mismatches, or unrealistic requirements."
    ),
});

export type MatchAnalysis = z.infer<typeof matchAnalysisSchema>;
