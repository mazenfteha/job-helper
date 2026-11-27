import { describe, it, expect, vi, beforeEach } from "vitest";
import { callModel } from "./client";

/**
 * Tests for callModel.
 *
 * We mock the @google/genai SDK so these tests:
 * - Don't hit the real API (no cost, no flakiness)
 * - Run fast
 * - Let us test error paths that are hard to trigger with a real API
 *
 * The mock replaces the GoogleGenAI class with a fake constructor that
 * returns an object with a `.models.generateContent()` method.
 */

// Mock the env module so callModel gets valid env vars
vi.mock("../env", () => ({
  getEnv: () => ({
    GEMINI_API_KEY: "test-api-key",
    GEMINI_MODEL: "gemini-2.5-flash",
    DATABASE_URL: "postgresql://localhost:5432/test",
  }),
}));

// This variable holds the mock response or an Error to throw.
// Each test sets it before calling callModel.
let mockResponse: { text: string | null; usageMetadata?: object } | Error;

// Mock the @google/genai SDK.
// GoogleGenAI is used as `new GoogleGenAI(...)`, so the mock must be a
// constructor (a function, not an arrow). Arrow functions can't be called
// with `new` — that's why the first version failed.
vi.mock("@google/genai", () => {
  return {
    GoogleGenAI: function GoogleGenAI() {
      return {
        models: {
          generateContent: async () => {
            if (mockResponse instanceof Error) {
              throw mockResponse;
            }
            return mockResponse;
          },
        },
      };
    },
  };
});

beforeEach(() => {
  // Reset to a valid response before each test
  mockResponse = {
    text: "This is a good match because...",
    usageMetadata: {
      promptTokenCount: 100,
      candidatesTokenCount: 50,
      totalTokenCount: 150,
    },
  };
});

describe("callModel", () => {
  it("returns text on a successful response", async () => {
    const result = await callModel("You are helpful", "Tell me something");

    expect(result).toBe("This is a good match because...");
  });

  it("throws when the response text is empty", async () => {
    mockResponse = { text: "" };

    await expect(
      callModel("You are helpful", "Tell me something")
    ).rejects.toThrow("Model returned an empty response");
  });

  it("throws when the response text is null", async () => {
    mockResponse = { text: null };

    await expect(
      callModel("You are helpful", "Tell me something")
    ).rejects.toThrow("Model returned an empty response");
  });

  it("throws when the API call fails", async () => {
    mockResponse = new Error("API rate limit exceeded");

    await expect(
      callModel("You are helpful", "Tell me something")
    ).rejects.toThrow("API rate limit exceeded");
  });

  it("logs token usage metadata to console", async () => {
    const consoleSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    await callModel("You are helpful", "Tell me something");

    expect(consoleSpy).toHaveBeenCalledWith(
      "[callModel] Token usage:",
      expect.objectContaining({
        model: "gemini-2.5-flash",
        promptTokens: 100,
        candidateTokens: 50,
        totalTokens: 150,
      })
    );

    consoleSpy.mockRestore();
  });
});
