import { describe, expect, it } from "vitest";
import { parseEnv } from "./env";

const validEnv = {
  GEMINI_API_KEY: "test-key",
  GEMINI_MODEL: "test-model",
  DATABASE_URL: "postgres://user:pass@localhost:5432/db",
};

describe("parseEnv", () => {
  it("returns the config when all variables are present", () => {
    expect(parseEnv(validEnv)).toEqual(validEnv);
  });

  it("throws a clear error naming the missing variable", () => {
    const withoutKey = { ...validEnv, GEMINI_API_KEY: undefined };
    expect(() => parseEnv(withoutKey)).toThrow(/GEMINI_API_KEY/);
  });

  it("rejects an invalid DATABASE_URL", () => {
    expect(() => parseEnv({ ...validEnv, DATABASE_URL: "not a url" })).toThrow(/DATABASE_URL/);
  });
});
