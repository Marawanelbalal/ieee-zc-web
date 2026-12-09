import assert from "node:assert/strict";
import { test } from "node:test";
import pg from "pg";
import { applyMigrations } from "../src/db/migrations";
import { env } from "../src/env";

test("concurrent migration runs leave a single applied row per migration", async () => {
  assert.equal(process.env.IEEE_ZC_MIGRATION_TEST, "1", "Use a disposable local database for this check.");
  await Promise.all([applyMigrations(), applyMigrations()]);

  const client = new pg.Client({ connectionString: env.DATABASE_URL });
  await client.connect();
  try {
    const { rows } = await client.query<{ total: string; distinct_timestamps: string }>(`
      select count(*) as total, count(distinct created_at) as distinct_timestamps
      from drizzle.__drizzle_migrations
    `);
    assert.ok(Number(rows[0].total) > 0);
    assert.equal(rows[0].total, rows[0].distinct_timestamps);
    await client.query("select id from committees limit 1");
  } finally {
    await client.end();
  }
});
