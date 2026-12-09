import { fileURLToPath } from "node:url";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import { env } from "../env";

const config = { migrationsFolder: fileURLToPath(new URL("../../drizzle/", import.meta.url)) };

export async function applyMigrations() {
  const files = readMigrationFiles(config);
  if (!files.length || files.some((file, index) => index > 0 && file.folderMillis <= files[index - 1].folderMillis)) {
    throw new Error("The Drizzle journal must contain migrations in increasing timestamp order.");
  }

  const client = new pg.Client({ connectionString: env.DATABASE_URL, connectionTimeoutMillis: 5_000 });
  try {
    await client.connect();
    await client.query("select pg_advisory_lock(hashtext($1))", ["ieee-zc-schema-migrations"]);
    const table = await client.query<{ exists: boolean }>(
      "select to_regclass('drizzle.__drizzle_migrations') is not null as exists",
    );
    if (table.rows[0].exists) {
      const { rows } = await client.query<{ hash: string; created_at: string }>(
        "select hash, created_at from drizzle.__drizzle_migrations order by created_at asc nulls first",
      );
      if (rows.some((row, index) => Number(row.created_at) !== files[index]?.folderMillis || row.hash !== files[index]?.hash)) {
        throw new Error("Migration history differs from the Drizzle journal. Restore the applied files and fix forward.");
      }
    }
    await migrate(drizzle(client), config);
  } finally {
    // Closing this dedicated connection releases the advisory lock, including on failure.
    await client.end();
  }
}
