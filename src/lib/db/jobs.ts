import { desc, ilike, or } from "drizzle-orm";
import { getDb } from "./index";
import { jobs, type JobRecord } from "./schema";

export interface SaveJobInput {
  title: string;
  company: string;
  url?: string | null;
  description: string;
  score?: number | null;
}

/**
 * Inserts a new job row into Postgres and returns the created record.
 */
export async function saveJob(input: SaveJobInput): Promise<JobRecord> {
  const db = getDb();
  const [created] = await db
    .insert(jobs)
    .values({
      title: input.title,
      company: input.company,
      url: input.url ?? null,
      description: input.description,
      score: input.score ?? null,
    })
    .returning();

  return created;
}

/**
 * Searches saved jobs using case-insensitive ILIKE across title, company,
 * and description, returning at most 10 most recent matches.
 */
export async function searchJobs(query: string): Promise<JobRecord[]> {
  const db = getDb();
  const trimmed = query.trim();

  if (!trimmed) {
    return db.select().from(jobs).orderBy(desc(jobs.createdAt)).limit(10);
  }

  const pattern = `%${trimmed}%`;
  return db
    .select()
    .from(jobs)
    .where(
      or(
        ilike(jobs.title, pattern),
        ilike(jobs.company, pattern),
        ilike(jobs.description, pattern)
      )
    )
    .orderBy(desc(jobs.createdAt))
    .limit(10);
}
