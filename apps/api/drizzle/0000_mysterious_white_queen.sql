CREATE TABLE "committees" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"public_summary" text DEFAULT '' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"content_state" text DEFAULT 'draft' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "committees_slug_unique" UNIQUE("slug"),
	CONSTRAINT "committee_slug_format" CHECK ("committees"."slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
	CONSTRAINT "committee_name_not_blank" CHECK (btrim("committees"."name") <> ''),
	CONSTRAINT "committee_content_state" CHECK ("committees"."content_state" in ('draft', 'published', 'unpublished', 'archived'))
);
