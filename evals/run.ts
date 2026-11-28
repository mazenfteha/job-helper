import { existsSync, readdirSync, readFileSync } from "fs";
import { join } from "path";
import { z } from "zod";
import { analyzeMatch } from "../src/lib/ai/analyze";
import { evalCaseSchema, evaluateCase, type EvalResult } from "./evaluator";

/**
 * Loads .env from the project root if GEMINI_API_KEY is not already set.
 * Keeps the eval runner self-contained without needing extra dependencies.
 */
function loadDotEnv(): void {
  const envPath = join(process.cwd(), ".env");
  if (!existsSync(envPath)) return;

  const lines = readFileSync(envPath, "utf-8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;

    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

async function main(): Promise<void> {
  loadDotEnv();

  const casesDir = join(process.cwd(), "evals", "cases");
  const files = readdirSync(casesDir)
    .filter((f) => f.endsWith(".json"))
    .sort();

  if (files.length === 0) {
    console.error("No .json eval case files found in evals/cases/");
    process.exit(1);
  }

  const allCases = files.flatMap((file) => {
    const raw = JSON.parse(readFileSync(join(casesDir, file), "utf-8"));
    return z.array(evalCaseSchema).parse(raw);
  });

  console.log(
    `Running ${allCases.length} eval cases (model: ${process.env.GEMINI_MODEL ?? "unset"})...\n`
  );

  const results: EvalResult[] = [];
  const DELAY_MS = 4200; // Stay under 15 RPM free-tier rate limit

  for (let i = 0; i < allCases.length; i++) {
    const evalCase = allCases[i];
    if (i > 0) {
      await new Promise((resolve) => setTimeout(resolve, DELAY_MS));
    }

    try {
      const actual = await analyzeMatch(evalCase.jobText);
      const res = evaluateCase(evalCase, actual);
      results.push(res);

      const tag = res.passed ? "PASS" : "FAIL";
      console.log(
        `[${tag}] ${evalCase.id} — score=${actual.score}, rec=${actual.recommendation}`
      );
      if (!res.passed) {
        for (const reason of res.reasons) {
          console.log(`       reason: ${reason}`);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      results.push({
        id: evalCase.id,
        passed: false,
        reasons: [`threw error: ${msg}`],
      });
      console.log(`[FAIL] ${evalCase.id} — error: ${msg}`);
    }
  }

  const passedCount = results.filter((r) => r.passed).length;
  const totalCount = results.length;
  const pct = Math.round((passedCount / totalCount) * 100);

  console.log(`\nSummary: ${passedCount}/${totalCount} passed (${pct}%)`);

  const failures = results.filter((r) => !r.passed);
  if (failures.length > 0) {
    console.log("\nFailures:");
    for (const f of failures) {
      console.log(`- ${f.id}: ${f.reasons.join("; ")}`);
    }
    process.exit(1);
  }
}

void main();
