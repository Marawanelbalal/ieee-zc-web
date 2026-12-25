import assert from "node:assert/strict";
import { once } from "node:events";
import { after, test } from "node:test";
import { inArray } from "drizzle-orm";
import express from "express";
import { db } from "../src/db/client";
import { applyMigrations } from "../src/db/migrations";
import { committees } from "../src/db/schema/committees";
import { events } from "../src/db/schema/events";
import { errorHandler } from "../src/middleware/error-handler";
import { routes } from "../src/routes";

after(() => db.$client.end());

const day = 24 * 60 * 60 * 1000;
const daysFromNow = (days: number) => new Date(Date.now() + days * day);

// Drizzle wraps the Postgres error; the SQLSTATE code is on the cause.
const pgCode = (code: string, constraint: string) => (error: unknown) => {
  const cause = (error as { cause?: { code?: string; constraint?: string } }).cause;
  return cause?.code === code && cause.constraint === constraint;
};

test("event constraints and public browsing", async (t) => {
  assert.equal(process.env.IEEE_ZC_EVENT_TEST, "1", "Use a fresh disposable local database for this check.");
  await applyMigrations();
  assert.deepEqual(await db.select({ id: events.id }).from(events).limit(1), [], "The database must have no events.");

  // Fake fixtures only.
  const [committee] = await db.insert(committees).values({
    slug: "demo-events-committee", name: "Demo committee", contentState: "published",
  }).returning();
  const [series, hiddenSeries, standalonePast] = await db.insert(events).values([
    { isSeries: true, title: "Demo Summit", contentState: "published" },
    { isSeries: true, title: "Hidden Series", contentState: "draft" },
    { title: "Old Meetup", eventType: "meetup", startsAt: new Date("2020-03-01T10:00:00Z"), contentState: "published" },
  ]).returning();
  const [past2025, upcoming2027, draft2026, hiddenEdition, workshop] = await db.insert(events).values([
    { parentId: series.id, editionYear: 2025, title: "Demo Summit 2025", eventType: "conference",
      startsAt: daysFromNow(-200), endsAt: daysFromNow(-199), contentState: "published" },
    { parentId: series.id, editionYear: 2027, title: "Demo Summit 2027", eventType: "conference",
      startsAt: daysFromNow(60), contentState: "published" },
    { parentId: series.id, editionYear: 2026, title: "Demo Summit 2026", contentState: "draft" },
    { parentId: hiddenSeries.id, editionYear: 2026, title: "Hidden Edition", startsAt: daysFromNow(10),
      contentState: "published" },
    { title: "Git 50% Faster", eventType: "workshop", committeeId: committee.id, startsAt: daysFromNow(5),
      endsAt: daysFromNow(5.1), contentState: "published" },
  ]).returning();
  const [draftStandalone] = await db.insert(events).values({ title: "Draft Talk", startsAt: daysFromNow(3) }).returning();

  t.after(async () => {
    const editions = [past2025, upcoming2027, draft2026, hiddenEdition, workshop, draftStandalone, standalonePast];
    await db.delete(events).where(inArray(events.id, editions.map(({ id }) => id)));
    await db.delete(events).where(inArray(events.id, [series.id, hiddenSeries.id]));
    await db.delete(committees).where(inArray(committees.id, [committee.id]));
  });

  // The database rejects a duplicate year and an invalid parent.
  await assert.rejects(
    db.insert(events).values({ parentId: series.id, editionYear: 2025, title: "Duplicate" }),
    pgCode("23505", "events_parent_year_unique"),
  );
  await assert.rejects(
    db.insert(events).values({ parentId: standalonePast.id, editionYear: 2025, title: "Bad parent" }),
    pgCode("23503", "events_parent_is_series_fk"),
  );
  await assert.rejects(
    db.insert(events).values({ parentId: "123e4567-e89b-42d3-a456-426614174000", editionYear: 2025, title: "No parent" }),
    pgCode("23503", "events_parent_is_series_fk"),
  );
  await assert.rejects(
    db.insert(events).values({ parentId: series.id, title: "No year" }),
    pgCode("23514", "events_edition_has_year"),
  );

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
  const get = async (path: string) => {
    const response = await fetch(`http://127.0.0.1:${address.port}/api${path}`);
    return { status: response.status, body: await response.json() };
  };
  const titles = (body: { items: { title: string }[] }) => body.items.map(({ title }) => title);

  // Upcoming and past are separate; drafts and editions of a hidden series never appear.
  const upcoming = await get("/events");
  assert.equal(upcoming.status, 200);
  assert.deepEqual(titles(upcoming.body), ["Git 50% Faster", "Demo Summit 2027"]);
  assert.deepEqual({ ...upcoming.body, items: undefined }, { items: undefined, page: 1, pageSize: 20, total: 2 });
  assert.equal(upcoming.body.items[0].kind, "standalone");
  assert.deepEqual(upcoming.body.items[0].committee, { id: committee.id, slug: committee.slug, name: committee.name });
  assert.deepEqual(upcoming.body.items[1].series, { id: series.id, title: "Demo Summit" });

  const past = await get("/events?when=past");
  assert.deepEqual(titles(past.body), ["Demo Summit 2025", "Old Meetup"]);

  // Search and filters combine with AND. "%" is matched literally.
  assert.deepEqual(titles((await get("/events?q=50%25")).body), ["Git 50% Faster"]);
  assert.deepEqual(titles((await get("/events?q=summit")).body), ["Demo Summit 2027"]);
  assert.deepEqual(titles((await get("/events?when=past&year=2025")).body), ["Demo Summit 2025"]);
  assert.deepEqual(titles((await get("/events?type=workshop")).body), ["Git 50% Faster"]);
  assert.deepEqual(titles((await get(`/events?committeeId=${committee.id}`)).body), ["Git 50% Faster"]);
  assert.deepEqual(titles((await get("/events?type=conference&q=git")).body), []);

  const paged = await get("/events?pageSize=1&page=2");
  assert.deepEqual(titles(paged.body), ["Demo Summit 2027"]);
  assert.equal(paged.body.total, 2);

  for (const bad of ["/events?pageSize=500", "/events?when=soon", "/events?year=abc", "/events?unknown=1", "/events/not-a-uuid"]) {
    const response = await get(bad);
    assert.equal(response.status, 400, bad);
    assert.match(response.body.error.code, /^INVALID_EVENT_/);
  }

  // A series lists only its published editions, newest first.
  const seriesPage = await get(`/events/${series.id}`);
  assert.equal(seriesPage.status, 200);
  assert.equal(seriesPage.body.kind, "series");
  assert.deepEqual(seriesPage.body.editions.map(({ editionYear }: { editionYear: number }) => editionYear), [2027, 2025]);

  const edition = await get(`/events/${upcoming2027.id}`);
  assert.equal(edition.body.kind, "edition");
  assert.deepEqual(edition.body.series, { id: series.id, title: "Demo Summit" });

  // Hidden records answer 404, including a published edition of an unpublished series.
  for (const hidden of [hiddenEdition, hiddenSeries, draft2026, draftStandalone]) {
    const response = await get(`/events/${hidden.id}`);
    assert.equal(response.status, 404, hidden.title);
    assert.equal(response.body.error.code, "EVENT_NOT_FOUND");
  }
  assert.equal((await get("/events/123e4567-e89b-42d3-a456-426614174000")).status, 404);
});
