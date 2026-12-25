import type { EventListQuery } from "@ieee-zc/shared";
import { and, count, desc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "../../db/client";
import { committees } from "../../db/schema/committees";
import { events } from "../../db/schema/events";
import { AppError } from "../../middleware/error-handler";

// The same table joined to itself: an edition's row and its series' row (self-referencing FK).
const parent = alias(events, "parent");

// Public rule: the row is published, and an edition's series is published too.
const isVisible = and(
  eq(events.contentState, "published"),
  or(isNull(events.parentId), eq(parent.contentState, "published")),
);

// An event is past once it has ended (or started, when it has no end time).
const endOrStart = sql`coalesce(${events.endsAt}, ${events.startsAt})`;
const isPast = sql`${endOrStart} < now()`;
const isUpcoming = sql`(${endOrStart} is null or ${endOrStart} >= now())`;

const eventFields = {
  id: events.id,
  isSeries: events.isSeries,
  title: events.title,
  description: events.description,
  eventType: events.eventType,
  format: events.format,
  location: events.location,
  theme: events.theme,
  editionYear: events.editionYear,
  startsAt: events.startsAt,
  endsAt: events.endsAt,
  recapUrl: events.recapUrl,
  series: { id: parent.id, title: parent.title },
  committee: { id: committees.id, slug: committees.slug, name: committees.name },
};

// Only show a committee that is itself public.
const committeeJoin = and(
  eq(committees.id, events.committeeId),
  eq(committees.active, true),
  eq(committees.contentState, "published"),
);

function kindOf(event: { isSeries: boolean; series: unknown }) {
  if (event.isSeries) return "series" as const;
  return event.series ? "edition" as const : "standalone" as const;
}

// Escape LIKE wildcards so a search for "50%" matches the text "50%".
function containsPattern(text: string) {
  return `%${text.replace(/[\\%_]/g, "\\$&")}%`;
}

export async function listPublicEvents(query: EventListQuery) {
  const filters = [
    isVisible,
    eq(events.isSeries, false),
    query.when === "past" ? isPast : isUpcoming,
  ];
  if (query.q) {
    const pattern = containsPattern(query.q);
    filters.push(or(ilike(events.title, pattern), ilike(events.description, pattern), ilike(events.theme, pattern)));
  }
  if (query.year) {
    filters.push(sql`coalesce(${events.editionYear}, extract(year from ${events.startsAt})::int) = ${query.year}`);
  }
  if (query.type) filters.push(eq(events.eventType, query.type));
  if (query.committeeId) filters.push(eq(events.committeeId, query.committeeId));
  const where = and(...filters);

  // Upcoming: soonest first. Past: most recent first.
  const order = query.when === "past"
    ? sql`${endOrStart} desc nulls last`
    : sql`${events.startsAt} asc nulls last`;

  const [rows, [{ total }]] = await Promise.all([
    db.select(eventFields).from(events)
      .leftJoin(parent, eq(parent.id, events.parentId))
      .leftJoin(committees, committeeJoin)
      .where(where)
      .orderBy(order, events.id)
      .limit(query.pageSize)
      .offset((query.page - 1) * query.pageSize),
    db.select({ total: count() }).from(events)
      .leftJoin(parent, eq(parent.id, events.parentId))
      .where(where),
  ]);

  return {
    items: rows.map(({ isSeries, ...event }) => ({ kind: kindOf({ isSeries, series: event.series }), ...event })),
    page: query.page,
    pageSize: query.pageSize,
    total,
  };
}

export async function getPublicEvent(eventId: string) {
  const [row] = await db.select(eventFields).from(events)
    .leftJoin(parent, eq(parent.id, events.parentId))
    .leftJoin(committees, committeeJoin)
    .where(and(eq(events.id, eventId), isVisible));

  // A hidden event and a missing one give the same answer, so drafts are not revealed.
  if (!row) throw new AppError(404, "EVENT_NOT_FOUND", "Event not found.");

  const { isSeries, ...event } = row;
  const kind = kindOf(row);
  if (!isSeries) return { kind, ...event };

  // A series page lists its published editions, newest first.
  const editions = await db.select({
    id: events.id,
    title: events.title,
    editionYear: events.editionYear,
    startsAt: events.startsAt,
    endsAt: events.endsAt,
    location: events.location,
    format: events.format,
  }).from(events)
    .where(and(eq(events.parentId, eventId), eq(events.contentState, "published")))
    .orderBy(desc(events.editionYear));

  return { kind, ...event, editions };
}
