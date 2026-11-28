import { describe, it, expect } from "vitest";
import { evaluateCase, type EvalCase } from "./evaluator";
import type { MatchAnalysis } from "../src/lib/ai/schemas/match";

const baseActual: MatchAnalysis = {
  score: 80,
  recommendation: "apply",
  summary: "Good Node.js and PostgreSQL match.",
  matchingSkills: ["TypeScript", "Node.js", "PostgreSQL"],
  missingSkills: ["Kubernetes"],
  redFlags: [],
};

const baseCase: EvalCase = {
  id: "sample-case",
  jobText: "A".repeat(60),
  expect: {
    scoreMin: 70,
    scoreMax: 90,
    recommendation: ["apply"],
    mustMentionMatching: ["typescript"],
    mustMentionMissing: ["kubernetes"],
  },
};

describe("evaluateCase", () => {
  it("passes when all expectations are met (case-insensitive skill check)", () => {
    const res = evaluateCase(baseCase, baseActual);
    expect(res.passed).toBe(true);
    expect(res.reasons).toEqual([]);
  });

  it("fails when score is outside [scoreMin, scoreMax]", () => {
    const res = evaluateCase(baseCase, { ...baseActual, score: 50 });
    expect(res.passed).toBe(false);
    expect(res.reasons[0]).toContain("score 50 < scoreMin 70");
  });

  it("fails when recommendation is not in allowed list", () => {
    const res = evaluateCase(baseCase, {
      ...baseActual,
      recommendation: "skip",
    });
    expect(res.passed).toBe(false);
    expect(res.reasons[0]).toContain('recommendation "skip"');
  });

  it("fails when expected matching or missing skill is absent", () => {
    const res = evaluateCase(baseCase, {
      ...baseActual,
      matchingSkills: ["PostgreSQL"],
      missingSkills: [],
    });
    expect(res.passed).toBe(false);
    expect(res.reasons).toEqual([
      'matchingSkills missing "typescript"',
      'missingSkills missing "kubernetes"',
    ]);
  });
});
