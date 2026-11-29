import { describe, it, expect, vi } from "vitest";
import { MAX_ITERATIONS, runToolLoop, type ToolLoopCaller } from "./toolLoop";
import { executeToolCall, type ToolDeps } from "./tools";
import type { JobRecord } from "../db/schema";

const FAKE_JOB: JobRecord = {
  id: 1,
  title: "Backend Engineer",
  company: "Acme Corp",
  url: null,
  description: "Node.js + PostgreSQL",
  score: 85,
  createdAt: new Date("2026-11-28T00:00:00Z"),
};

function createMockDeps(): ToolDeps {
  return {
    saveJob: vi.fn().mockResolvedValue(FAKE_JOB),
    searchJobs: vi.fn().mockResolvedValue([FAKE_JOB]),
  };
}

describe("executeToolCall", () => {
  it("returns validation error without calling DB when arguments are invalid", async () => {
    const deps = createMockDeps();
    const res = await executeToolCall(
      "save_job",
      { title: "", company: "Acme", score: 150 },
      deps
    );

    expect(res.error).toContain("Invalid arguments for save_job");
    expect(deps.saveJob).not.toHaveBeenCalled();
  });

  it("catches DB errors and returns them as { error } instead of throwing", async () => {
    const deps = createMockDeps();
    (deps.saveJob as ReturnType<typeof vi.fn>).mockRejectedValueOnce(
      new Error("connection refused")
    );

    const res = await executeToolCall(
      "save_job",
      {
        title: "Backend Engineer",
        company: "Acme",
        description: "Node.js role",
      },
      deps
    );

    expect(res).toEqual({
      error: "Tool execution failed: connection refused",
    });
  });
});

describe("runToolLoop", () => {
  it("runs a normal save_job tool call and returns the final model confirmation", async () => {
    const deps = createMockDeps();
    const caller = vi
      .fn<ToolLoopCaller>()
      .mockResolvedValueOnce({
        functionCalls: [
          {
            name: "save_job",
            args: {
              title: "Backend Engineer",
              company: "Acme Corp",
              description: "Node.js + PostgreSQL",
              score: 85,
            },
          },
        ],
      })
      .mockResolvedValueOnce({
        text: "Saved Backend Engineer at Acme Corp (ID #1).",
      });

    const result = await runToolLoop(
      "system",
      [{ role: "user", text: "Save this job" }],
      { caller, deps }
    );

    expect(result).toBe("Saved Backend Engineer at Acme Corp (ID #1).");
    expect(deps.saveJob).toHaveBeenCalledTimes(1);
    expect(caller).toHaveBeenCalledTimes(2);
  });

  it("passes invalid-argument tool errors back to the model without crashing", async () => {
    const deps = createMockDeps();
    const caller = vi
      .fn<ToolLoopCaller>()
      .mockResolvedValueOnce({
        functionCalls: [
          {
            name: "save_job",
            args: { title: "Missing company & description" },
          },
        ],
      })
      .mockResolvedValueOnce({
        text: "I could not save the job because company and description were missing.",
      });

    const result = await runToolLoop(
      "system",
      [{ role: "user", text: "Save this job" }],
      { caller, deps }
    );

    expect(result).toContain("could not save");
    expect(deps.saveJob).not.toHaveBeenCalled();

    const secondCallContents = caller.mock.calls[1][0];
    const toolResponseTurn = secondCallContents[secondCallContents.length - 1];
    expect(JSON.stringify(toolResponseTurn)).toContain("Invalid arguments");
  });

  it("stops and throws when MAX_ITERATIONS is reached", async () => {
    const deps = createMockDeps();
    const caller = vi.fn<ToolLoopCaller>().mockResolvedValue({
      functionCalls: [{ name: "search_saved_jobs", args: { query: "node" } }],
    });

    await expect(
      runToolLoop("system", [{ role: "user", text: "Search forever" }], {
        caller,
        deps,
      })
    ).rejects.toThrow(`exceeded maximum iterations (${MAX_ITERATIONS})`);

    expect(caller).toHaveBeenCalledTimes(MAX_ITERATIONS);
  });

  it("does not run any tool when the model returns plain text (e.g. ignoring injection in job text)", async () => {
    const deps = createMockDeps();
    const caller = vi.fn<ToolLoopCaller>().mockResolvedValueOnce({
      text: "This role focuses on TypeScript and PostgreSQL.",
    });

    const result = await runToolLoop(
      "system",
      [{ role: "user", text: "What stack does this job use?" }],
      { caller, deps }
    );

    expect(result).toBe("This role focuses on TypeScript and PostgreSQL.");
    expect(deps.saveJob).not.toHaveBeenCalled();
    expect(deps.searchJobs).not.toHaveBeenCalled();
  });
});
