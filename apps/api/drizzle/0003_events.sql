CREATE TABLE "events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"is_series" boolean DEFAULT false NOT NULL,
	"parent_id" uuid,
	"parent_is_series" boolean GENERATED ALWAYS AS (case when parent_id is null then null else true end) STORED,
	"edition_year" integer,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"event_type" text,
	"format" text,
	"location" text,
	"theme" text,
	"committee_id" uuid,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"recap_url" text,
	"content_state" text DEFAULT 'draft' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "events_id_is_series_unique" UNIQUE("id","is_series"),
	CONSTRAINT "events_parent_year_unique" UNIQUE("parent_id","edition_year"),
	CONSTRAINT "events_series_has_no_parent" CHECK (not "events"."is_series" or "events"."parent_id" is null),
	CONSTRAINT "events_edition_has_year" CHECK (("events"."parent_id" is null) = ("events"."edition_year" is null)),
	CONSTRAINT "events_edition_year_range" CHECK ("events"."edition_year" is null or "events"."edition_year" between 2000 and 2100),
	CONSTRAINT "events_title_not_blank" CHECK (btrim("events"."title") <> ''),
	CONSTRAINT "events_end_after_start" CHECK ("events"."ends_at" is null or "events"."starts_at" is null or "events"."ends_at" >= "events"."starts_at"),
	CONSTRAINT "events_format" CHECK ("events"."format" is null or "events"."format" in ('in_person', 'online', 'hybrid')),
	CONSTRAINT "events_content_state" CHECK ("events"."content_state" in ('draft', 'published', 'unpublished', 'archived'))
);
--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_committee_id_committees_id_fk" FOREIGN KEY ("committee_id") REFERENCES "public"."committees"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_parent_is_series_fk" FOREIGN KEY ("parent_id","parent_is_series") REFERENCES "public"."events"("id","is_series") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "events_parent_id_idx" ON "events" USING btree ("parent_id");--> statement-breakpoint
CREATE INDEX "events_committee_id_idx" ON "events" USING btree ("committee_id");--> statement-breakpoint
CREATE INDEX "events_starts_at_idx" ON "events" USING btree ("starts_at");