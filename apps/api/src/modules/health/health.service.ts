import { sql } from "drizzle-orm";
import { db } from "../../db/client";
import { AppError } from "../../middleware/error-handler";

export async function checkReadiness() {
  try {
    await db.execute(sql`select 1`);
  } catch {
    throw new AppError(503, "DATABASE_UNAVAILABLE", "PostgreSQL is unavailable.");
  }
}
