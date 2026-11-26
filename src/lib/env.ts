import { z } from "zod";

// Server-only config. Validated on first use, so a missing variable
// fails with a clear message instead of a confusing error deep inside a request.
const envSchema = z.object({
  GEMINI_API_KEY: z.string().min(1, "GEMINI_API_KEY is missing. Add it to .env"),
  GEMINI_MODEL: z.string().min(1, "GEMINI_MODEL is missing. Add it to .env"),
  DATABASE_URL: z.url("DATABASE_URL must be a valid URL"),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment variables:\n${problems}`);
  }
  return result.data;
}

let cached: Env | undefined;

// Call this from server code (API routes, lib/ai, lib/db). Never from client components.
export function getEnv(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}
