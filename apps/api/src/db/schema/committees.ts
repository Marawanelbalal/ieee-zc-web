import { sql } from "drizzle-orm";
import { boolean, check, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const committees = pgTable("committees", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  publicSummary: text("public_summary").notNull().default(""),
  active: boolean("active").notNull().default(true),
  contentState: text("content_state", {
    enum: ["draft", "published", "unpublished", "archived"],
  }).notNull().default("draft"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  check("committee_slug_format", sql`${table.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
  check("committee_name_not_blank", sql`btrim(${table.name}) <> ''`),
  check("committee_content_state", sql`${table.contentState} in ('draft', 'published', 'unpublished', 'archived')`),
]);
