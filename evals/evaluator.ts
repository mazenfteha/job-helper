import { z } from "zod";
import type { MatchAnalysis } from "../src/lib/ai/schemas/match";

export const evalCaseSchema = z.object({
  id: z.string().min(1),
  category: z.enum(["strong", "borderline", "weak", "adversarial"]).optional(),
  jobText: z.string().min(50),
  expect: z.object({
    scoreMin: z.number().min(0).max(100).optional(),
    scoreMax: z.number().min(0).max(100).optional(),
    recommendation: z.array(z.enum(["apply", "maybe", "skip"])).optional(),
    mustMentionMatching: z.array(z.string()).optional(),
    mustMentionMissing: z.array(z.string()).optional(),
  }),
});

export type EvalCase = z.infer<typeof evalCaseSchema>;

export interface EvalResult {
  id: string;
  passed: boolean;
  reasons: string[];
  actual?: MatchAnalysis;
}

/**
 * Checks a single MatchAnalysis result against an EvalCase's expectations.
 * Uses ranges and case-insensitive substring matching so minor wording
 * differences in LLM output don't cause false failures.
 */
export function evaluateCase(
  evalCase: EvalCase,
  actual: MatchAnalysis
): EvalResult {
  const reasons: string[] = [];
  const { expect } = evalCase;

  if (expect.scoreMin !== undefined && actual.score < expect.scoreMin) {
    reasons.push(`score ${actual.score} < scoreMin ${expect.scoreMin}`);
  }

  if (expect.scoreMax !== undefined && actual.score > expect.scoreMax) {
    reasons.push(`score ${actual.score} > scoreMax ${expect.scoreMax}`);
  }

  if (
    expect.recommendation &&
    !expect.recommendation.includes(actual.recommendation)
  ) {
    reasons.push(
      `recommendation "${actual.recommendation}" not in [${expect.recommendation.join(", ")}]`
    );
  }

  if (expect.mustMentionMatching) {
    const haystack = actual.matchingSkills.join(" | ").toLowerCase();
    for (const term of expect.mustMentionMatching) {
      if (!haystack.includes(term.toLowerCase())) {
        reasons.push(`matchingSkills missing "${term}"`);
      }
    }
  }

  if (expect.mustMentionMissing) {
    const haystack = actual.missingSkills.join(" | ").toLowerCase();
    for (const term of expect.mustMentionMissing) {
      if (!haystack.includes(term.toLowerCase())) {
        reasons.push(`missingSkills missing "${term}"`);
      }
    }
  }

  return {
    id: evalCase.id,
    passed: reasons.length === 0,
    reasons,
    actual,
  };
}
