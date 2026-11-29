import { Type, type FunctionDeclaration } from "@google/genai";
import { z } from "zod";
import { saveJob, searchJobs, type SaveJobInput } from "../db/jobs";
import type { JobRecord } from "../db/schema";

export const saveJobArgsSchema = z.object({
  title: z.string().min(1, "Job title is required").max(200),
  company: z.string().min(1, "Company name is required").max(200),
  url: z.string().url("URL must be valid").optional(),
  description: z.string().min(1, "Job description is required").max(15000),
  score: z.number().int().min(0).max(100).optional(),
});

export const searchSavedJobsArgsSchema = z.object({
  query: z.string().max(200).default(""),
});

export const toolDeclarations: FunctionDeclaration[] = [
  {
    name: "save_job",
    description:
      "Saves a job posting to the user's database. ONLY call this when the user explicitly asks to save the job.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: {
          type: Type.STRING,
          description: "Job title, e.g. Senior Backend Engineer",
        },
        company: {
          type: Type.STRING,
          description: "Company name, or 'Unknown' if not stated in the posting",
        },
        url: {
          type: Type.STRING,
          description: "Optional job posting URL if provided",
        },
        description: {
          type: Type.STRING,
          description: "The job description text",
        },
        score: {
          type: Type.INTEGER,
          description: "Optional 0-100 match score if known",
        },
      },
      required: ["title", "company", "description"],
    },
  },
  {
    name: "search_saved_jobs",
    description:
      "Searches the user's saved jobs in the database by keyword across title, company, and description. Pass an empty string to list recent saved jobs.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: "Keyword to search for, e.g. 'backend' or 'Stripe'",
        },
      },
      required: ["query"],
    },
  },
];

export interface ToolDeps {
  saveJob: (input: SaveJobInput) => Promise<JobRecord>;
  searchJobs: (query: string) => Promise<JobRecord[]>;
}

const defaultDeps: ToolDeps = {
  saveJob,
  searchJobs,
};

/**
 * Validates tool arguments with Zod and runs the requested tool.
 * Validation or DB errors are caught and returned as `{ error: "..." }`
 * so the tool loop never crashes and the model can recover or explain.
 */
export async function executeToolCall(
  name: string,
  rawArgs: unknown,
  deps: ToolDeps = defaultDeps
): Promise<Record<string, unknown>> {
  try {
    if (name === "save_job") {
      const parsed = saveJobArgsSchema.safeParse(rawArgs);
      if (!parsed.success) {
        const issues = parsed.error.issues
          .map((i) => `${i.path.join(".") || "args"}: ${i.message}`)
          .join("; ");
        return { error: `Invalid arguments for save_job: ${issues}` };
      }

      const saved = await deps.saveJob(parsed.data);
      return {
        saved: true,
        job: {
          id: saved.id,
          title: saved.title,
          company: saved.company,
          score: saved.score,
          createdAt: saved.createdAt,
        },
      };
    }

    if (name === "search_saved_jobs") {
      const parsed = searchSavedJobsArgsSchema.safeParse(rawArgs ?? {});
      if (!parsed.success) {
        const issues = parsed.error.issues
          .map((i) => `${i.path.join(".") || "args"}: ${i.message}`)
          .join("; ");
        return { error: `Invalid arguments for search_saved_jobs: ${issues}` };
      }

      const matches = await deps.searchJobs(parsed.data.query);
      return {
        count: matches.length,
        jobs: matches.map((j) => ({
          id: j.id,
          title: j.title,
          company: j.company,
          url: j.url,
          score: j.score,
          createdAt: j.createdAt,
        })),
      };
    }

    return { error: `Unknown tool: ${name}` };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Tool execution failed";
    return { error: `Tool execution failed: ${message}` };
  }
}
