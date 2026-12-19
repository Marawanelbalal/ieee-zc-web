import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  foreignKey,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { committees } from "./committees";

// One table for standalone events, series and editions (issue #9).
//   standalone: is_series = false, parent_id = null, edition_year = null
//   series:     is_series = true,  parent_id = null, edition_year = null
//   edition:    is_series = false, parent_id = <series id>, edition_year = <year>
export const events = pgTable("events", {
  id: uuid("id").defaultRandom().primaryKey(),
  isSeries: boolean("is_series").notNull().default(false),
  parentId: uuid("parent_id"),
  // Always true when parent_id is set, so the composite foreign key below
  // can only point at a row whose is_series is true.
  parentIsSeries: boolean("parent_is_series")
    .generatedAlwaysAs(sql`case when parent_id is null then null else true end`),
  editionYear: integer("edition_year"),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  eventType: text("event_type"),
  format: text("format", { enum: ["in_person", "online", "hybrid"] }),
  location: text("location"),
  theme: text("theme"),
  committeeId: uuid("committee_id").references((): AnyPgColumn => committees.id, { onDelete: "restrict" }),
  startsAt: timestamp("starts_at", { withTimezone: true }),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  recapUrl: text("recap_url"),
  contentState: text("content_state", {
    enum: ["draft", "published", "unpublished", "archived"],
  }).notNull().default("draft"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  // Target for the parent foreign key: (id, is_series) pairs.
  unique("events_id_is_series_unique").on(table.id, table.isSeries),
  // An edition's parent must exist and must be a series.
  foreignKey({
    name: "events_parent_is_series_fk",
    columns: [table.parentId, table.parentIsSeries],
    foreignColumns: [table.id, table.isSeries],
  }).onDelete("restrict"),
  // No two editions of one series for the same year.
  unique("events_parent_year_unique").on(table.parentId, table.editionYear),
  check("events_series_has_no_parent", sql`not ${table.isSeries} or ${table.parentId} is null`),
  check("events_edition_has_year", sql`(${table.parentId} is null) = (${table.editionYear} is null)`),
  check("events_edition_year_range", sql`${table.editionYear} is null or ${table.editionYear} between 2000 and 2100`),
  check("events_title_not_blank", sql`btrim(${table.title}) <> ''`),
  check("events_end_after_start", sql`${table.endsAt} is null or ${table.startsAt} is null or ${table.endsAt} >= ${table.startsAt}`),
  check("events_format", sql`${table.format} is null or ${table.format} in ('in_person', 'online', 'hybrid')`),
  check("events_content_state", sql`${table.contentState} in ('draft', 'published', 'unpublished', 'archived')`),
  index("events_parent_id_idx").on(table.parentId),
  index("events_committee_id_idx").on(table.committeeId),
  index("events_starts_at_idx").on(table.startsAt),
]);
