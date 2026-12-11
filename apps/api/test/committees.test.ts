import assert from "node:assert/strict";
import { once } from "node:events";
import { after, test } from "node:test";
import { eq, inArray } from "drizzle-orm";
import express from "express";
import { db } from "../src/db/client";
import { applyMigrations } from "../src/db/migrations";
import { committees } from "../src/db/schema/committees";
import { errorHandler } from "../src/middleware/error-handler";
import { editCommittee } from "../src/modules/committees/committees.service";
import { routes } from "../src/routes";

after(() => db.$client.end());

test("committee visibility and edits", async (t) => {
  assert.equal(process.env.IEEE_ZC_COMMITTEE_TEST, "1", "Use a fresh disposable local database for this check.");
  await applyMigrations();
  const existing = await db.select({ id: committees.id }).from(committees).limit(1);
  assert.deepEqual(existing, [], "The database must have no committee records.");

  const fixtures = await db.insert(committees).values([
    { slug: "demo-published", name: "Published committee", publicSummary: "Example only", contentState: "published" },
    { slug: "demo-draft", name: "Draft committee" },
    { slug: "demo-inactive", name: "Inactive committee", active: false, contentState: "published" },
  ]).returning();
  t.after(async () => {
    await db.delete(committees).where(inArray(committees.id, fixtures.map(({ id }) => id)));
  });

  const app = express();
  app.use(express.json());
  app.use("/api", routes);
  app.use(errorHandler);
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const baseUrl = `http://127.0.0.1:${address.port}/api`;

  const [published] = fixtures;
  const visible = {
    id: published.id,
    slug: published.slug,
    name: published.name,
    publicSummary: published.publicSummary,
  };
  const list = await fetch(`${baseUrl}/committees`);
  assert.equal(list.status, 200);
  assert.deepEqual(await list.json(), [visible]);

  const renamed = { ...visible, name: "Renamed committee" };
  assert.deepEqual(await editCommittee(published.id, { name: " Renamed committee " }), renamed);
  const updatedList = await fetch(`${baseUrl}/committees`);
  assert.deepEqual(await updatedList.json(), [renamed]);

  const [before] = await db.select().from(committees).where(eq(committees.id, published.id));
  for (const invalid of [{}, { name: "   " }, { name: "Ignored", slug: "changed-slug" }]) {
    await assert.rejects(editCommittee(published.id, invalid), { status: 400, code: "INVALID_COMMITTEE_EDIT" });
  }
  const admin = await fetch(`${baseUrl}/admin/committees/${published.id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: "Unauthorized edit" }),
  });
  assert.equal(admin.status, 404);
  await admin.text();
  const [after] = await db.select().from(committees).where(eq(committees.id, published.id));
  assert.deepEqual(after, before);
});
