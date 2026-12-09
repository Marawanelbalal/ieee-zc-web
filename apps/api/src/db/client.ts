import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { env } from "../env";

const pool = new pg.Pool({
  connectionString: env.DATABASE_URL,
  connectionTimeoutMillis: 2_000,
  query_timeout: 2_000,
});

pool.on("error", () => console.error("An idle database connection was lost."));

export const db = drizzle(pool);
