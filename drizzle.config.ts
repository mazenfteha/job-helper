import { defineConfig } from "drizzle-kit";

// Ensure drizzle-kit loads .env when run from the CLI
process.loadEnvFile?.();

export default defineConfig({
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url:
      process.env.DATABASE_URL ??
      "postgres://jobhelper:jobhelper@127.0.0.1:5433/jobhelper",
  },
});
