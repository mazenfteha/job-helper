import { describe, it, expect, vi } from "vitest";
import { analyzeMatch, ModelOutputError } from "./analyze";
import type { MatchAnalysis } from "./schemas/match";

vi.mock("./prompts/match", () => ({
  MATCH_SYSTEM_INSTRUCTION: "Mock system instruction",
  formatJobInput: (job: string) => `<JOB_DESCRIPTION>${job}</JOB_DESCRIPTION>`,
}));

const VALID_REPORT: MatchAnalysis = {
  score: 82,
  recommendation: "apply",
  summary: "Strong backend TypeScript and PostgreSQL match.",
  matchingSkills: ["TypeScript", "Node.js", "PostgreSQL", "Stripe"],
  missingSkills: ["Kubernetes"],
  redFlags: [],
};

describe("analyzeMatch", () => {
  it("returns validated MatchAnalysis on the first try", async () => {
    const caller = vi.fn().mockResolvedValueOnce(JSON.stringify(VALID_REPORT));

    const result = await analyzeMatch("A".repeat(60), caller);

    expect(result).toEqual(VALID_REPORT);
    expect(caller).toHaveBeenCalledTimes(1);
  });

  it("retries once when the first response is invalid JSON and succeeds on retry", async () => {
    const caller = vi
      .fn()
      .mockResolvedValueOnce("not valid json {{{")
      .mockResolvedValueOnce(JSON.stringify(VALID_REPORT));

    const result = await analyzeMatch("A".repeat(60), caller);

    expect(result).toEqual(VALID_REPORT);
    expect(caller).toHaveBeenCalledTimes(2);
    // Second call should include the validation error feedback
    expect(caller.mock.calls[1][1]).toContain("Invalid JSON");
  });

  it("throws ModelOutputError when both attempts return invalid output", async () => {
    const caller = vi
      .fn()
      .mockResolvedValueOnce("bad json 1")
      .mockResolvedValueOnce("bad json 2");

    await expect(analyzeMatch("A".repeat(60), caller)).rejects.toThrow(
      ModelOutputError
    );
    expect(caller).toHaveBeenCalledTimes(2);
  });

  it("rejects valid JSON with an invalid shape (e.g. score > 100) and retries", async () => {
    const invalidShape = { ...VALID_REPORT, score: 150 };
    const caller = vi
      .fn()
      .mockResolvedValueOnce(JSON.stringify(invalidShape))
      .mockResolvedValueOnce(JSON.stringify(invalidShape));

    await expect(analyzeMatch("A".repeat(60), caller)).rejects.toThrow(
      /Model returned invalid match analysis after retry/
    );
    expect(caller).toHaveBeenCalledTimes(2);
    expect(caller.mock.calls[1][1]).toContain("score");
  });
});
